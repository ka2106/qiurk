import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it } from 'vitest';
import {
  normalizeContracts,
  normalizeGo,
  normalizeKs2,
  normalizeMeta,
  normalizeOplaty,
  normalizeUpd,
} from '../src/data/source';

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(resolve(cwd(), 'public/data', file), 'utf8'));
}

describe('подготовленный набор данных', () => {
  const meta = normalizeMeta(readJson('meta.json'));
  const contracts = normalizeContracts(readJson('dogovory.json'));
  const ks2 = normalizeKs2(readJson('ks2.json'));
  const upd = normalizeUpd(readJson('upd.json'));
  const go = normalizeGo(readJson('go.json'));
  const oplaty = normalizeOplaty(readJson('oplaty.json'));

  it('совпадает по количеству строк с meta.json', () => {
    expect(contracts.length).toBe(meta?.counts['dogovory.json']);
    expect(ks2.length).toBe(meta?.counts['ks2.json']);
    expect(upd.length).toBe(meta?.counts['upd.json']);
    expect(go.length).toBe(meta?.counts['go.json']);
    expect(oplaty.length).toBe(meta?.counts['oplaty.json']);
  });

  it('содержит корректные id и числовые суммы после нормализации', () => {
    expect(contracts.every((row) => Number.isFinite(row.idA))).toBe(true);
    expect(contracts.every((row) => row.cost === null || Number.isFinite(row.cost))).toBe(true);
    expect(ks2.every((row) => Number.isFinite(row.idA))).toBe(true);
    expect(upd.every((row) => Number.isFinite(row.idA))).toBe(true);
    expect(go.every((row) => Number.isFinite(row.idA))).toBe(true);
    expect(oplaty.every((row) => row.amount === null || Number.isFinite(row.amount))).toBe(true);
  });

  it('сохраняет уникальные договоры внутри общего числа строк', () => {
    const uniqueIds = new Set(contracts.map((row) => row.idA));
    expect(uniqueIds.size).toBeGreaterThan(0);
    expect(uniqueIds.size).toBeLessThan(contracts.length);
  });
});
