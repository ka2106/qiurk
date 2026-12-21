import { describe, expect, it } from 'vitest';
import type { SnapshotDataset } from '../src/data/source';
import { buildPeriodSlices } from '../src/lib/snapshotSlices';
import type { QiurkSummary } from '../src/types/qiurk';

function makeDataset(): SnapshotDataset {
  return {
    date: '2026-12-21',
    contracts: [
      {
        idA: 1,
        idH: 1,
        object: 'Омск',
        work: 'Работа',
        contractor: 'ООО Тест',
        contract: 'Договор 1',
        contractUrl: '',
        date: '2026-12-21',
        cost: 1000,
        report: '',
        statusWork: '',
        statusA: 'Законтрактован',
        paid: 500,
      },
      {
        idA: 2,
        idH: 2,
        object: 'Тюмень',
        work: 'Работа',
        contractor: 'ООО Тест',
        contract: 'Договор 2',
        contractUrl: '',
        date: '2026-12-22',
        cost: 2000,
        report: '',
        statusWork: '',
        statusA: 'Законтрактован',
        paid: 0,
      },
    ],
    related: {
      ks2: [
        {
          idA: 1,
          idH: 1,
          object: 'Омск',
          work: 'Работа',
          contractor: 'ООО Тест',
          contract: 'Договор 1',
          dateBase: '2026-12-01',
          cost: 1000,
          ksNum: '1',
          dateKs: '2026-12-21',
          sumKs: 300,
          idStatus: '',
          payment: '',
          linkUrl: '',
          status: 'Оплачено',
        },
        {
          idA: 1,
          idH: 1,
          object: 'Омск',
          work: 'Работа',
          contractor: 'ООО Тест',
          contract: 'Договор 1',
          dateBase: '2026-12-01',
          cost: 1000,
          ksNum: '2',
          dateKs: '2026-12-22',
          sumKs: 200,
          idStatus: '',
          payment: '',
          linkUrl: '',
          status: 'Ожидаем КС',
        },
      ],
      upd: [],
      oplaty: [
        {
          idH: 1,
          idA: 1,
          date: '2026-12-21',
          amount: 400,
          purpose: 'Аванс',
          status: 'Оплачено',
          contractor: 'ООО Тест',
          object: 'Омск',
        },
      ],
    },
    meta: null,
    summary: { version: 1, contracts: {} } as unknown as QiurkSummary,
  };
}

describe('snapshot period slices', () => {
  it('группирует общие цифры по дням, неделям и месяцам', () => {
    const dataset = makeDataset();
    const days = buildPeriodSlices(dataset, 'day');
    expect(days.map((slice) => slice.key)).toEqual(['2026-12-21', '2026-12-22']);
    expect(days[0]).toMatchObject({
      contractsCount: 1,
      contractsSum: 1000,
      ks2Count: 1,
      ks2Sum: 300,
      paymentsCount: 1,
      paymentsSum: 400,
    });
    const months = buildPeriodSlices(dataset, 'month');
    expect(months).toHaveLength(1);
    expect(months[0]).toMatchObject({
      key: '2026-12',
      contractsCount: 2,
      contractsSum: 3000,
      ks2Count: 2,
      ks2Sum: 500,
      paymentsCount: 1,
      paymentsSum: 400,
    });
    const weeks = buildPeriodSlices(dataset, 'week');
    expect(weeks).toHaveLength(1);
    expect(weeks[0].ks2Count).toBe(2);
    expect(weeks[0].paymentsSum).toBe(400);
  });
});
