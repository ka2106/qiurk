#!/usr/bin/env node
/**
 * Ежедневная выгрузка QIURK из Google Sheets «28_07» и сохранение снимков.
 *
 * Обычный запуск:
 *   node scripts/snapshot-data.mjs
 *   — читает таблицу через Apps Script bridge, обновляет public/data/*.json
 *     и сохраняет сжатый снимок в public/data/snapshots/YYYY-MM-DD/.
 *
 * Создание снимка из уже готовых файлов (без обращения к Google):
 *   node scripts/snapshot-data.mjs --from-dir <папка> --date YYYY-MM-DD
 *
 * Настройки bridge берутся из переменных окружения
 * QIURK_BRIDGE_URL / QIURK_BRIDGE_SECRET / QIURK_BRIDGE_BOOK или из
 * локального файла scripts/sheets-bridge.local (не коммитится).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildSummary } from '../src/data/domain.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const SNAPSHOT_DIR = path.join(DATA_DIR, 'snapshots');
const FILES = ['dogovory.json', 'ks2.json', 'upd.json', 'oplaty.json'];

function arg(name, def = null) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return def;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : true;
}

function loadBridgeConfig() {
  let url = process.env.QIURK_BRIDGE_URL || '';
  let secret = process.env.QIURK_BRIDGE_SECRET || '';
  let book = process.env.QIURK_BRIDGE_BOOK || '';
  if ((!url || !secret) && fs.existsSync(path.join(ROOT, 'scripts', 'sheets-bridge.local'))) {
    const local = JSON.parse(
      fs
        .readFileSync(path.join(ROOT, 'scripts', 'sheets-bridge.local'), 'utf8')
        .replace(/^\uFEFF/, ''),
    );
    url ||= local.url || '';
    secret ||= local.secret || '';
    book ||= local.book || '';
  }
  if (!url || !secret) {
    throw new Error(
      'Не заданы QIURK_BRIDGE_URL / QIURK_BRIDGE_SECRET (env или scripts/sheets-bridge.local)',
    );
  }
  return { url, secret, book: book || 'main' };
}

async function bridge(config, params) {
  const query = new URLSearchParams({
    secret: config.secret,
    book: config.book,
    ...params,
  });
  const response = await fetch(`${config.url}?${query}`, { redirect: 'follow' });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Bridge вернул не JSON: ${text.slice(0, 300)}`);
  }
  if (!json.ok) throw new Error(json.error || 'Ошибка bridge');
  return json;
}

function colLetter(n) {
  let result = '';
  let value = n;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

async function readSheet(config, info, name, chunk = 2000) {
  const sheet = info.get(name);
  if (!sheet) throw new Error(`Нет листа: ${name}`);
  const rows = [];
  for (let start = 1; start <= sheet.lastRow; start += chunk) {
    const end = Math.min(sheet.lastRow, start + chunk - 1);
    const data = await bridge(config, {
      op: 'values',
      sheet: name,
      range: `A${start}:${colLetter(sheet.lastCol)}${end}`,
      mode: 'raw',
    });
    rows.push(...data.values);
  }
  return rows;
}

async function readLinks(config, name, column, firstRow, lastRow, chunk = 2000) {
  const out = [];
  for (let start = firstRow; start <= lastRow; start += chunk) {
    const end = Math.min(lastRow, start + chunk - 1);
    const data = await bridge(config, {
      op: 'links',
      sheet: name,
      range: `${column}${start}:${column}${end}`,
    });
    for (const row of data.links) out.push(row[0] || '');
  }
  return out;
}

function str(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

function numOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const normalized = String(value).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (normalized === '') return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

// Google Sheets date -> Moscow yyyy-MM-dd; dirty strings stay as-is.
const ISO_DATE_RE = /^[+-]?\d{4,6}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
function dateStr(value) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    const timestamp = Date.parse(value);
    if (Number.isFinite(timestamp)) {
      const iso = new Date(timestamp + 3 * 3600 * 1000).toISOString();
      const match = /^([+-]?\d{4,6})-(\d{2})-(\d{2})T/.exec(iso);
      if (match) {
        const year = Number(match[1].replace('+', ''));
        const yearString = year >= 0 && year < 10000 ? String(year).padStart(4, '0') : String(year);
        return `${yearString}-${match[2]}-${match[3]}`;
      }
    }
  }
  return typeof value === 'string' ? value : String(value);
}

function cleanCell(value) {
  return value === null || value === undefined ? '' : value;
}

async function exportFromBridge() {
  const t0 = Date.now();
  const config = loadBridgeConfig();
  const infoResponse = await bridge(config, { op: 'info' });
  const info = new Map(infoResponse.sheets.map((sheet) => [sheet.name, sheet]));

  const dogRaw = await readSheet(config, info, 'договоры');
  const dogLinks = await readLinks(config, 'договоры', 'E', 2, dogRaw.length);
  const dog = [];
  for (let i = 1; i < dogRaw.length; i++) {
    const row = dogRaw[i].map(cleanCell);
    if (!row.some((value) => value !== '')) continue;
    const idA = numOrNull(row[10]);
    if (idA === null) continue;
    const idH = numOrNull(row[7]);
    dog.push({
      idA,
      idH: idH ?? idA,
      object: str(row[0]),
      work: str(row[1]),
      contractor: str(row[3]),
      contract: str(row[4]),
      contractUrl: dogLinks[i - 1] || '',
      date: dateStr(row[5]),
      cost: numOrNull(row[11]),
      report: str(row[12]),
      statusWork: str(row[13]),
      statusA: str(row[14]),
      paid: numOrNull(row[15]),
    });
  }

  const dogByKey = new Map();
  const normKey = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  for (const row of dog) {
    const key = `${row.idA}|${normKey(row.contract)}`;
    if (!dogByKey.has(key)) dogByKey.set(key, new Set());
    dogByKey.get(key).add(row.idH);
  }

  const ksRaw = await readSheet(config, info, 'КС2');
  const ksLinks = await readLinks(config, 'КС2', 'L', 2, ksRaw.length);
  const ks2 = [];
  for (let i = 1; i < ksRaw.length; i++) {
    const row = ksRaw[i].map(cleanCell);
    if (!row.some((value) => value !== '')) continue;
    const idH = numOrNull(row[1]);
    const idA = numOrNull(row[19]);
    if (idH === null || idA === null) continue;
    ks2.push({
      idA,
      idH,
      object: str(row[0]),
      work: str(row[2]),
      contractor: str(row[3]),
      contract: str(row[4]),
      dateBase: dateStr(row[5]),
      cost: numOrNull(row[6]),
      ksNum: str(row[7]),
      dateKs: dateStr(row[8]),
      sumKs: numOrNull(row[9]),
      idStatus: str(row[10]),
      payment: str(row[11]),
      linkUrl: ksLinks[i - 1] || '',
      status: str(row[12]),
    });
  }

  const updRaw = await readSheet(config, info, 'УПД data');
  const upd = [];
  for (let i = 1; i < updRaw.length; i++) {
    const row = updRaw[i].map(cleanCell);
    if (!row.some((value) => value !== '')) continue;
    const idA = numOrNull(row[1]);
    if (idA === null) continue;
    const contract = str(row[4]);
    const candidates = dogByKey.get(`${idA}|${normKey(contract)}`);
    const idH =
      candidates && candidates.size === 1
        ? [...candidates][0]
        : candidates && candidates.has(idA)
          ? idA
          : candidates
            ? [...candidates][0]
            : idA;
    upd.push({
      idA,
      idH,
      object: str(row[0]),
      work: str(row[2]),
      contractor: str(row[3]),
      contract,
      dateBase: dateStr(row[5]),
      cost: numOrNull(row[6]),
      updNum: str(row[7]),
      dateUpd: dateStr(row[8]),
      sumUpd: numOrNull(row[9]),
    });
  }

  const opRaw = await readSheet(config, info, 'оплаты');
  const oplaty = [];
  for (let i = 1; i < opRaw.length; i++) {
    const row = opRaw[i].map(cleanCell);
    if (!row.some((value) => value !== '')) continue;
    oplaty.push({
      idH: numOrNull(row[0]),
      date: dateStr(row[1]),
      amount: numOrNull(row[2]),
      purpose: str(row[3]),
      status: str(row[4]),
      contractor: str(row[5]),
      object: str(row[6]),
      idA: numOrNull(row[7]),
    });
  }

  const meta = {
    exportedAt: new Date().toISOString(),
    today: dateStr(new Date().toISOString()),
    durationMs: Date.now() - t0,
    counts: {
      'dogovory.json': dog.length,
      'ks2.json': ks2.length,
      'upd.json': upd.length,
      'oplaty.json': oplaty.length,
    },
    issues: [],
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const writeJson = (file, data) => {
    fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data));
  };
  writeJson('dogovory.json', dog);
  writeJson('ks2.json', ks2);
  writeJson('upd.json', upd);
  writeJson('oplaty.json', oplaty);
  writeJson('meta.json', meta);
  const goPath = path.join(DATA_DIR, 'go.json');
  if (fs.existsSync(goPath)) fs.unlinkSync(goPath);

  const summary = buildSummary({ contracts: dog, ks2, upd, oplaty, meta });
  fs.writeFileSync(path.join(DATA_DIR, 'summary.json'), `${JSON.stringify(summary)}\n`);

  console.log(
    `[snapshot] exported ${meta.today}: договоры ${dog.length}, КС2 ${ks2.length}, УПД ${upd.length}, оплаты ${oplaty.length}`,
  );
}

function gzipJsonFile(sourcePath, targetPath) {
  const source = fs.readFileSync(sourcePath, 'utf8');
  const compressed = gzipSync(Buffer.from(source, 'utf8'), { level: 6 });
  fs.writeFileSync(targetPath, compressed);
}

function updateManifest(entry) {
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  const manifestPath = path.join(SNAPSHOT_DIR, 'index.json');
  let entries = [];
  if (fs.existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (Array.isArray(parsed.snapshots)) entries = parsed.snapshots;
    } catch {
      entries = [];
    }
  }
  entries = entries.filter((item) => item && item.date !== entry.date);
  entries.push(entry);
  entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  fs.writeFileSync(
    manifestPath,
    `${JSON.stringify({ version: 1, snapshots: entries }, null, 2)}\n`,
  );
  return entries;
}

function saveSnapshotFromDir(sourceDir, date) {
  for (const file of [...FILES, 'meta.json']) {
    if (!fs.existsSync(path.join(sourceDir, file))) {
      throw new Error(`В ${sourceDir} нет ${file}`);
    }
  }
  const dateValue = String(date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    throw new Error(`Некорректная дата снимка: ${dateValue || '(пусто)'}`);
  }
  const meta = JSON.parse(fs.readFileSync(path.join(sourceDir, 'meta.json'), 'utf8'));
  const targetDir = path.join(SNAPSHOT_DIR, dateValue);
  fs.mkdirSync(targetDir, { recursive: true });

  for (const file of [...FILES, 'meta.json']) {
    gzipJsonFile(path.join(sourceDir, file), path.join(targetDir, `${file}.gz`));
  }
  const contracts = JSON.parse(fs.readFileSync(path.join(sourceDir, 'dogovory.json'), 'utf8'));
  const ks2 = JSON.parse(fs.readFileSync(path.join(sourceDir, 'ks2.json'), 'utf8'));
  const upd = JSON.parse(fs.readFileSync(path.join(sourceDir, 'upd.json'), 'utf8'));
  const oplaty = JSON.parse(fs.readFileSync(path.join(sourceDir, 'oplaty.json'), 'utf8'));
  const summary = buildSummary({ contracts, ks2, upd, oplaty, meta });
  fs.writeFileSync(
    path.join(targetDir, 'summary.json.gz'),
    gzipSync(Buffer.from(JSON.stringify(summary), 'utf8'), { level: 6 }),
  );

  const entries = updateManifest({
    date: dateValue,
    exportedAt: meta.exportedAt || '',
    counts: meta.counts || {},
  });
  console.log(`[snapshot] saved ${dateValue} → ${path.relative(ROOT, targetDir)} (${entries.length} дат)`);
}

async function main() {
  const fromDir = arg('from-dir');
  const explicitDate = arg('date');
  if (fromDir && fromDir !== true) {
    const sourceDir = path.resolve(ROOT, fromDir);
    const ownMeta = JSON.parse(fs.readFileSync(path.join(sourceDir, 'meta.json'), 'utf8'));
    saveSnapshotFromDir(sourceDir, explicitDate || ownMeta.today);
    return;
  }

  await exportFromBridge();
  const meta = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'meta.json'), 'utf8'));
  saveSnapshotFromDir(DATA_DIR, explicitDate || meta.today);
}

main().catch((error) => {
  console.error('[snapshot] ошибка:', error instanceof Error ? error.message : error);
  process.exit(1);
});
