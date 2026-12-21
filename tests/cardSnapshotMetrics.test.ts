import { describe, expect, it } from 'vitest';
import { buildContractCardMetrics } from '../src/lib/cardSnapshotMetrics';
import type { CardDatasetLike } from '../src/lib/cardSnapshotMetrics';
import type { QiurkSummary } from '../src/types/qiurk';

describe('card snapshot metrics', () => {
  it('считает показатели договора по снимку', () => {
    const dataset: CardDatasetLike = {
      contracts: [
        {
          idA: 1, idH: 2, object: 'Омск', work: 'Работа', contractor: 'ООО Тест',
          contract: 'Договор', contractUrl: '', date: '2026-12-16', cost: 1000,
          report: '', statusWork: '', statusA: 'Законтрактован', paid: 600,
        },
      ],
      related: {
        ks2: [
          { idA: 1, idH: 2, object: 'Омск', work: 'Работа', contractor: 'ООО Тест', contract: 'Договор', dateBase: '2026-12-16', cost: 1000, ksNum: '1', dateKs: '2026-12-16', sumKs: 300, idStatus: '', payment: '', linkUrl: '', status: 'Оплачено' },
        ],
        upd: [],
        oplaty: [
          { idH: 2, idA: 1, date: '2026-12-16', amount: 400, purpose: 'Аванс', status: 'Оплачено', contractor: 'ООО Тест', object: 'Омск' },
        ],
      },
      summary: { version: 1, contracts: {} } as unknown as QiurkSummary,
    };
    const metrics = buildContractCardMetrics(dataset, 1, 2);
    expect(Object.fromEntries(metrics.map((m) => [m.key, m.value]))).toMatchObject({
      cost: 1000,
      paid: 600,
      closed: 300,
      toClose: 300,
      ks2: 1,
      ks2Sum: 300,
      payments: 1,
    });
  });
});
