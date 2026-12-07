#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DATA_DIR = resolve(process.cwd(), 'public/data');
const FILES = ['dogovory.json', 'ks2.json', 'upd.json', 'go.json', 'oplaty.json'];
const MAX_EXAMPLES = 5;

const hardErrors = [];
const warningGroups = new Map();
const issues = [];

function readJson(file) {
  try {
    return JSON.parse(readFileSync(resolve(DATA_DIR, file), 'utf8'));
  } catch (error) {
    hardErrors.push(`${file}: не удалось прочитать или разобрать JSON — ${error.message}`);
    return [];
  }
}

function warn(kind, message) {
  const group = warningGroups.get(kind) ?? { count: 0, examples: [] };
  group.count++;
  if (group.examples.length < MAX_EXAMPLES) group.examples.push(message);
  warningGroups.set(kind, group);
  issues.push({ kind, message });
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBlank(value) {
  return value === null || value === undefined || value === '';
}

function validateDate(value, file, index, field) {
  if (isBlank(value)) return;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    warn('Некорректные даты', `${file}[${index}].${field}: ${JSON.stringify(value)}`);
    return;
  }
  const [, , month, day] = value.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? [];
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  if (monthNumber < 1 || monthNumber > 12 || dayNumber < 1 || dayNumber > 31) {
    warn('Некорректные даты', `${file}[${index}].${field}: ${value}`);
  }
}

function validateNumber(value, file, index, field) {
  if (isBlank(value)) return;
  if (!isFiniteNumber(value)) {
    hardErrors.push(`${file}[${index}].${field}: ожидалось число, получено ${JSON.stringify(value)}`);
  }
}

function validateId(row, file, index, { required }) {
  if (isBlank(row.idA)) {
    if (required) hardErrors.push(`${file}[${index}].idA: отсутствует обязательный идентификатор`);
    return;
  }
  if (!isFiniteNumber(row.idA)) {
    hardErrors.push(`${file}[${index}].idA: ожидалось число, получено ${JSON.stringify(row.idA)}`);
  }
}

function validateRows(file, rows, checks) {
  if (!Array.isArray(rows)) {
    hardErrors.push(`${file}: ожидался массив записей`);
    return;
  }

  rows.forEach((row, index) => {
    if (!row || typeof row !== 'object') {
      hardErrors.push(`${file}[${index}]: ожидался объект`);
      return;
    }
    checks(row, index);
  });
}

const meta = readJson('meta.json');
const data = Object.fromEntries(FILES.map((file) => [file, readJson(file)]));

if (!meta || typeof meta !== 'object' || !meta.counts) {
  hardErrors.push('meta.json: отсутствует объект counts');
} else {
  for (const file of FILES) {
    const expected = meta.counts[file];
    const actual = Array.isArray(data[file]) ? data[file].length : 0;
    if (typeof expected !== 'number') {
      warn('meta.json', `нет count для ${file}`);
    } else if (expected !== actual) {
      hardErrors.push(`${file}: count в meta.json = ${expected}, фактически ${actual}`);
    }
  }
}

validateRows('dogovory.json', data['dogovory.json'], (row, index) => {
  validateId(row, 'dogovory.json', index, { required: true });
  validateNumber(row.cost, 'dogovory.json', index, 'cost');
  validateNumber(row.paid, 'dogovory.json', index, 'paid');
  validateDate(row.date, 'dogovory.json', index, 'date');
  if (isFiniteNumber(row.cost) && isFiniteNumber(row.paid) && row.paid > row.cost) {
    warn('paid > cost', `dogovory.json[${index}] (idA ${row.idA}): ${row.paid} > ${row.cost}`);
  }
});

validateRows('ks2.json', data['ks2.json'], (row, index) => {
  validateId(row, 'ks2.json', index, { required: true });
  validateNumber(row.sumKs, 'ks2.json', index, 'sumKs');
  validateDate(row.dateKs, 'ks2.json', index, 'dateKs');
  validateDate(row.dateBase, 'ks2.json', index, 'dateBase');
});

validateRows('upd.json', data['upd.json'], (row, index) => {
  validateId(row, 'upd.json', index, { required: true });
  validateNumber(row.sumUpd, 'upd.json', index, 'sumUpd');
  validateDate(row.dateUpd, 'upd.json', index, 'dateUpd');
});

validateRows('go.json', data['go.json'], (row, index) => {
  validateId(row, 'go.json', index, { required: true });
  validateDate(row.dateReport, 'go.json', index, 'dateReport');
});

validateRows('oplaty.json', data['oplaty.json'], (row, index) => {
  validateId(row, 'oplaty.json', index, { required: false });
  validateNumber(row.amount, 'oplaty.json', index, 'amount');
  validateDate(row.date, 'oplaty.json', index, 'date');
});

const contracts = Array.isArray(data['dogovory.json']) ? data['dogovory.json'] : [];
const contractIds = new Set(contracts.map((row) => row.idA).filter(isFiniteNumber));

const activeById = new Map();
for (const row of contracts) {
  if (String(row.statusA ?? '').trim().toLowerCase() !== 'законтрактован') continue;
  activeById.set(row.idA, (activeById.get(row.idA) ?? 0) + 1);
}
const duplicateActive = [...activeById.entries()].filter(([, count]) => count > 1);
if (duplicateActive.length > 0) {
  warn(
    'Дубли активных idA',
    `${duplicateActive.length} idA имеют несколько активных строк (возможен двойной счёт); примеры: ` +
      duplicateActive.slice(0, 3).map(([idA, count]) => `${idA} × ${count}`).join(', '),
  );
}

for (const file of ['ks2.json', 'upd.json', 'go.json', 'oplaty.json']) {
  const rows = Array.isArray(data[file]) ? data[file] : [];
  const orphans = rows.filter((row) => isFiniteNumber(row.idA) && !contractIds.has(row.idA));
  if (orphans.length > 0) {
    warn('Сиротские idA', `${file}: ${orphans.length} строк ссылаются на отсутствующие idA`);
  }
}

let warningCount = 0;
for (const [kind, group] of warningGroups) {
  warningCount += group.count;
  console.warn(`[data] ${kind}: ${group.count}. Примеры: ${group.examples.join(' | ')}`);
}
for (const message of hardErrors) {
  console.error(`[data] error: ${message}`);
}

console.log(
  `[data] проверено: ${FILES.map((file) => `${file} ${Array.isArray(data[file]) ? data[file].length : 0}`).join(', ')}`,
);
console.log(`[data] предупреждений: ${warningCount}, ошибок: ${hardErrors.length}`);

if (process.argv.includes('--report')) {
  const reportPath = resolve(process.cwd(), 'reports/data-issues.csv');
  const escape = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const rows = [
    'type,details',
    ...issues.map((issue) => `${escape(issue.kind)},${escape(issue.message)}`),
  ];
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${rows.join('\n')}\n`, 'utf8');
  console.log(`[data] подробный отчёт: ${reportPath}`);
}

if (hardErrors.length > 0) process.exit(1);
