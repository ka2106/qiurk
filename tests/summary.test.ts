import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it } from 'vitest';
import {
  aggregatePaymentPurposes,
  computeKpi,
  computeKpiFromSummary,
  contractedIds,
  monthlyClosures,
  monthlyClosuresFromSummary,
  monthlyPayments,
  monthlyPaymentsFromSummary,
  paymentPurposesFromSummary,
  summarizeKs2Statuses,
  summarizeKs2StatusesFromSummary,
  type KpiSummary,
} from '../src/data/selectors';
import {
  normalizeContracts,
  normalizeKs2,
  normalizeOplaty,
  normalizeUpd,
} from '../src/data/source';
import type { QiurkSummary, RelatedData } from '../src/types/qiurk';

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(resolve(cwd(), 'public/data', file), 'utf8'));
}

function expectClose(actual: number, expected: number) {
  const tolerance = Math.max(0.01, Math.abs(expected) * 1e-9);
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

const summary = readJson('summary.json') as QiurkSummary;
const contracts = normalizeContracts(readJson('dogovory.json'));
const related: RelatedData = {
  ks2: normalizeKs2(readJson('ks2.json')),
  upd: normalizeUpd(readJson('upd.json')),
  oplaty: normalizeOplaty(readJson('oplaty.json')),
};

describe('summary.json', () => {
  it('совпадает по счётчикам с исходными файлами', () => {
    expect(summary.counts['dogovory.json']).toBe(contracts.length);
    expect(summary.counts['ks2.json']).toBe(related.ks2.length);
    expect(summary.counts['upd.json']).toBe(related.upd.length);
    expect(summary.counts['oplaty.json']).toBe(related.oplaty.length);
  });

  it('даёт тот же KPI, что и расчёт по полным связанным данным', () => {
    const expected = computeKpi(contracts, related);
    const actual = computeKpiFromSummary(contracts, summary);
    const numericFields = [
      'totalRows',
      'uniqueContracts',
      'contracted',
      'contractedUnique',
      'terminated',
      'other',
      'contractedCost',
      'contractedPaid',
      'paidShare',
      'ks2Count',
      'ks2Sum',
      'ks2PaidCount',
      'ks2PaidSum',
      'ks2WorkCount',
      'ks2WorkSum',
      'ks2Awaiting',
      'ks2Cancelled',
      'updCount',
      'updSum',
      'closedSum',
      'closureShare',
      'remainder',
      'workKinds',
      'objectCount',
      'contractorCount',
    ] as const satisfies readonly (keyof KpiSummary)[];

    for (const field of numericFields) {
      expectClose(actual[field], expected[field]);
    }
  });

  it('совпадает по статусам КС2', () => {
    const expected = summarizeKs2Statuses(contractedIds(contracts), related.ks2);
    const actual = summarizeKs2StatusesFromSummary(summary);

    expect(actual.totalCount).toBe(expected.totalCount);
    expectClose(actual.totalSum, expected.totalSum);

    const actualByStatus = new Map(actual.entries.map((entry) => [entry.status, entry]));
    for (const entry of expected.entries) {
      const match = actualByStatus.get(entry.status);
      expect(match?.count).toBe(entry.count);
      expectClose(match?.sum ?? 0, entry.sum);
    }
  });

  it('совпадает по оплатам по месяцам', () => {
    const expected = monthlyPayments(contractedIds(contracts), related.oplaty);
    const actual = monthlyPaymentsFromSummary(summary);

    expect(actual).toHaveLength(expected.length);
    expected.forEach((point, index) => {
      expect(actual[index]?.key).toBe(point.key);
      expect(actual[index]?.label).toBe(point.label);
      expect(actual[index]?.count).toBe(point.count);
      expectClose(actual[index]?.amount ?? 0, point.amount);
    });
  });

  it('совпадает по закрытиям по месяцам', () => {
    const activeIds = contractedIds(contracts);
    const expected = monthlyClosures(activeIds, related.ks2, related.upd);
    const actual = monthlyClosuresFromSummary(summary);

    expect(actual).toHaveLength(expected.length);
    expected.forEach((point, index) => {
      expect(actual[index]?.key).toBe(point.key);
      expect(actual[index]?.label).toBe(point.label);
      expectClose(actual[index]?.ks2 ?? 0, point.ks2);
      expectClose(actual[index]?.upd ?? 0, point.upd);
      expectClose(actual[index]?.total ?? 0, point.total);
    });
  });

  it('совпадает по назначениям платежей', () => {
    const expected = aggregatePaymentPurposes(contractedIds(contracts), related.oplaty);
    const actual = paymentPurposesFromSummary(summary);

    expect(actual).toHaveLength(expected.length);
    expected.forEach((entry, index) => {
      expect(actual[index]?.name).toBe(entry.name);
      expect(actual[index]?.count).toBe(entry.count);
      expectClose(actual[index]?.sum ?? 0, entry.sum);
    });
  });

  it('хранит корректные агрегаты по конкретному договору', () => {
    const idA = Number(Object.keys(summary.contracts)[0]);
    const aggregate = summary.contracts[String(idA)];
    expect(aggregate).toBeDefined();

    const ks2Rows = related.ks2.filter((row) => row.idA === idA);
    const updRows = related.upd.filter((row) => row.idA === idA);
    const oplatyRows = related.oplaty.filter((row) => row.idA === idA);

    expect(aggregate.k[0]).toBe(ks2Rows.length);
    expect(aggregate.u[0]).toBe(updRows.length);
    expect(aggregate.o[0]).toBe(oplatyRows.length);
  });
});
