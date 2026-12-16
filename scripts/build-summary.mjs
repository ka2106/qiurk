#!/usr/bin/env node
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DATA_DIR = resolve(process.cwd(), 'public/data');
const OUTPUT = resolve(DATA_DIR, 'summary.json');
const FILES = ['dogovory.json', 'ks2.json', 'upd.json', 'oplaty.json'];

const KS2_PAID = 'оплачено';
const KS2_AWAITING = 'ожидаем кс';
const KS2_TERMINATION = 'расторжение';

function readJson(file) {
  return JSON.parse(readFileSync(resolve(DATA_DIR, file), 'utf8'));
}

function readRows(file) {
  const data = readJson(file);
  return Array.isArray(data) ? data : [];
}

function asNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeStatus(value) {
  return String(value ?? '').trim().toLowerCase();
}

function monthKey(value) {
  const match = /^(\d{4})-(\d{2})/.exec(String(value ?? ''));
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? `${match[1]}-${match[2]}` : null;
}

function emptyAggregate() {
  return {
    k: [0, 0, 0, 0, 0, 0, 0, 0],
    u: [0, 0],
    o: [0, 0],
  };
}

const meta = readJson('meta.json');
const contracts = readRows('dogovory.json');
const ks2 = readRows('ks2.json');
const upd = readRows('upd.json');
const oplaty = readRows('oplaty.json');

function hasCost(row) {
  const cost = asNumber(row.cost);
  return cost !== null && cost > 0;
}

const pricedContracts = contracts.filter(hasCost);
const activeIds = new Set(
  pricedContracts
    .filter((row) => normalizeStatus(row.statusA) === 'законтрактован')
    .map((row) => asNumber(row.idA))
    .filter((idA) => idA !== null),
);

const pricedIds = new Set(
  pricedContracts.map((row) => asNumber(row.idA)).filter((idA) => idA !== null),
);

const aggregates = new Map();

function aggregateFor(idA) {
  let aggregate = aggregates.get(idA);
  if (!aggregate) {
    aggregate = emptyAggregate();
    aggregates.set(idA, aggregate);
  }
  return aggregate;
}

for (const row of ks2) {
  const idA = asNumber(row.idA);
  if (idA === null || !pricedIds.has(idA)) continue;

  const aggregate = aggregateFor(idA);
  const sum = asNumber(row.sumKs) ?? 0;
  aggregate.k[0]++;
  aggregate.k[1] += sum;

  const status = normalizeStatus(row.status);
  if (status === KS2_PAID) {
    aggregate.k[2]++;
    aggregate.k[3] += sum;
  } else if (status === KS2_AWAITING) {
    aggregate.k[6]++;
  } else if (status === KS2_TERMINATION) {
    aggregate.k[7]++;
  } else {
    aggregate.k[4]++;
    aggregate.k[5] += sum;
  }
}

for (const row of upd) {
  const idA = asNumber(row.idA);
  if (idA === null || !pricedIds.has(idA)) continue;

  const aggregate = aggregateFor(idA);
  aggregate.u[0]++;
  aggregate.u[1] += asNumber(row.sumUpd) ?? 0;
}

for (const row of oplaty) {
  const idA = asNumber(row.idA);
  if (idA === null || !pricedIds.has(idA)) continue;

  const aggregate = aggregateFor(idA);
  aggregate.o[0]++;
  aggregate.o[1] += asNumber(row.amount) ?? 0;
}

const contractsOut = {};
for (const [idA, aggregate] of [...aggregates.entries()].sort(([a], [b]) => a - b)) {
  contractsOut[String(idA)] = aggregate;
}

const statusGroups = new Map();
for (const row of ks2) {
  const idA = asNumber(row.idA);
  if (idA === null || !activeIds.has(idA)) continue;

  const raw = String(row.status ?? '').trim();
  const key = normalizeStatus(raw) || 'без статуса';
  const group = statusGroups.get(key) ?? { status: raw || 'Без статуса', count: 0, sum: 0 };
  group.count++;
  group.sum += asNumber(row.sumKs) ?? 0;
  statusGroups.set(key, group);
}

const ks2Statuses = [...statusGroups.values()].sort(
  (a, b) => b.count - a.count || a.status.localeCompare(b.status, 'ru'),
);

const monthlyMap = new Map();
for (const row of oplaty) {
  const idA = asNumber(row.idA);
  if (idA === null || !activeIds.has(idA)) continue;

  const key = monthKey(row.date);
  if (!key) continue;

  const bucket = monthlyMap.get(key) ?? [0, 0];
  bucket[0] += asNumber(row.amount) ?? 0;
  bucket[1]++;
  monthlyMap.set(key, bucket);
}

const monthly = {};
for (const key of [...monthlyMap.keys()].sort()) {
  monthly[key] = monthlyMap.get(key);
}

const summary = {
  version: 1,
  sourceExportedAt: typeof meta?.exportedAt === 'string' ? meta.exportedAt : '',
  counts: {
    'dogovory.json': contracts.length,
    'ks2.json': ks2.length,
    'upd.json': upd.length,
    'oplaty.json': oplaty.length,
  },
  contracts: contractsOut,
  ks2Statuses,
  monthly,
};

writeFileSync(OUTPUT, `${JSON.stringify(summary)}\n`, 'utf8');

const size = statSync(OUTPUT).size;
console.log(
  `[summary] ${Object.keys(contractsOut).length} договоров с агрегатами, ` +
    `${ks2Statuses.length} статусов КС2, ${Object.keys(monthly).length} месяцев; ` +
    `${(size / 1024).toFixed(0)} КБ`,
);
