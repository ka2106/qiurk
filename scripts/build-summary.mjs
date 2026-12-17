#!/usr/bin/env node
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildSummary } from '../src/data/domain.mjs';

const DATA_DIR = resolve(process.cwd(), 'public/data');
const OUTPUT = resolve(DATA_DIR, 'summary.json');

function readJson(file) {
  return JSON.parse(readFileSync(resolve(DATA_DIR, file), 'utf8'));
}

function readRows(file) {
  const data = readJson(file);
  return Array.isArray(data) ? data.filter((item) => item && typeof item === 'object') : [];
}

const meta = readJson('meta.json');
const summary = buildSummary({
  contracts: readRows('dogovory.json'),
  ks2: readRows('ks2.json'),
  upd: readRows('upd.json'),
  oplaty: readRows('oplaty.json'),
  meta,
});

writeFileSync(OUTPUT, `${JSON.stringify(summary)}\n`, 'utf8');

const size = statSync(OUTPUT).size;
console.log(
  `[summary] ${Object.keys(summary.contracts).length} договоров с агрегатами, ` +
    `${summary.ks2Statuses.length} статусов КС2, ${Object.keys(summary.monthly).length} месяцев; ` +
    `${(size / 1024).toFixed(0)} КБ`,
);
