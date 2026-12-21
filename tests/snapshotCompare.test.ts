import { describe, expect, it } from 'vitest';
import type { SnapshotDataset } from '../src/data/source';
import { buildSnapshotComparison, formatDelta } from '../src/lib/snapshotCompare';
import type { QiurkSummary } from '../src/types/qiurk';

function emptySummary(): QiurkSummary {
  return {
    version: 1,
    contracts: {},
    ks2Statuses: [],
    monthly: {},
    monthlyClosures: {},
    paymentPurposes: [],
    counts: {},
  } as unknown as QiurkSummary;
}

function dataset(date: string, cost: number, ks2Sum: number): SnapshotDataset {
  const contracts = [
    {
      idA: 1,
      idH: 1,
      object: 'Омск',
      work: 'Работа',
      contractor: 'ООО Тест',
      contract: 'Договор 1',
      contractUrl: '',
      date: '2026-12-01',
      cost,
      report: '',
      statusWork: '',
      statusA: 'Законтрактован',
      paid: cost / 2,
    },
  ];
  const summary = {
    ...emptySummary(),
    contracts: {
      '1': {
        k: [0, 0, 0, 0, 0, 0, 0, 0],
        u: [0, 0],
        o: [0, 0],
      },
    },
  } as unknown as QiurkSummary;
  return {
    date,
    contracts,
    related: {
      ks2: ks2Sum
        ? [
            {
              idA: 1,
              idH: 1,
              object: 'Омск',
              work: 'Работа',
              contractor: 'ООО Тест',
              contract: 'Договор 1',
              dateBase: '2026-12-01',
              cost,
              ksNum: '1',
              dateKs: '2026-12-10',
              sumKs: ks2Sum,
              idStatus: '',
              payment: '',
              linkUrl: '',
              status: 'Оплачено',
            },
          ]
        : [],
      upd: [],
      oplaty: [],
    },
    meta: {
      exportedAt: `${date}T10:00:00.000Z`,
      today: date,
      durationMs: 0,
      counts: { 'dogovory.json': 1, 'ks2.json': ks2Sum ? 1 : 0, 'upd.json': 0, 'oplaty.json': 0 },
      issues: [],
    },
    summary,
  };
}

describe('snapshot comparison', () => {
  it('считает дельту показателей и изменения договоров и КС2', () => {
    const base = dataset('2026-12-15', 1000, 0);
    const compare = dataset('2026-12-16', 1500, 200);
    compare.contracts = [
      ...compare.contracts,
      {
        ...compare.contracts[0],
        idA: 2,
        idH: 2,
        contract: 'Договор 2',
        cost: 300,
      },
    ];
    const comparison = buildSnapshotComparison(base, compare);
    const costMetric = comparison.metrics.find((metric) => metric.key === 'cost');
    expect(costMetric?.delta).toBe(800);
    expect(costMetric ? formatDelta(costMetric).replace(/\u00A0/g, ' ') : '').toContain('+800');
    const addedContract = comparison.contracts.added.find((item) =>
      item.detail.includes('Договор 2'),
    );
    expect(addedContract).toMatchObject({
      title: 'Омск · ООО Тест',
      detail: 'Работа · Договор 2',
      idA: 2,
    });
    expect(comparison.ks2.added).toHaveLength(1);
    expect(comparison.ks2.added[0].title).toBe('Омск · ООО Тест · КС2 № 1 · 10.12.2026');
    expect(comparison.ks2.added[0].detail).toBe('Договор 1 · Работа');
    expect(comparison.ks2Summary.addedCount).toBe(1);
  });

  it('отслеживает переходы статусов КС2 и срез по статусам', () => {
    const base = dataset('2026-12-15', 1000, 200);
    const compare = dataset('2026-12-16', 1000, 200);
    base.related.ks2[0].status = 'Ожидаем КС';
    compare.related.ks2[0].status = 'Оплачено';
    const comparison = buildSnapshotComparison(base, compare);
    expect(comparison.ks2Transitions).toEqual([
      { from: 'Ожидаем КС', to: 'Оплачено', count: 1, sum: 200 },
    ]);
    expect(comparison.ks2StatusChanges).toHaveLength(1);
    expect(comparison.ks2StatusChanges[0]).toMatchObject({
      from: 'Ожидаем КС',
      to: 'Оплачено',
      sum: 200,
      idA: 1,
      idH: 1,
    });
    expect(comparison.ks2Summary.statusChangedCount).toBe(1);
    expect(comparison.ks2Summary.changedCount).toBe(1);
    const waiting = comparison.ks2StatusDeltas.find((item) => item.status === 'Ожидаем КС');
    expect(waiting).toMatchObject({ baseCount: 1, compareCount: 0 });
    const paid = comparison.ks2StatusDeltas.find((item) => item.status === 'Оплачено');
    expect(paid).toMatchObject({ baseCount: 0, compareCount: 1, compareSum: 200 });
  });
});
