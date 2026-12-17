import { describe, expect, it } from 'vitest';
import {
  buildSummary,
  classifyKs2Status,
  groupPaymentPurposes,
  monthKey,
  monthRange,
} from '../src/data/domain.mjs';

describe('domain helpers', () => {
  it('классифицирует статусы КС2', () => {
    expect(classifyKs2Status('Оплачено')).toBe('paid');
    expect(classifyKs2Status(' ожидаем кс ')).toBe('awaiting');
    expect(classifyKs2Status('Расторжение')).toBe('termination');
    expect(classifyKs2Status('ФСК')).toBe('work');
    expect(classifyKs2Status('')).toBe('work');
  });

  it('строит диапазон месяцев и отсекает некорректные даты', () => {
    expect(monthKey('2025-12-01')).toBe('2025-12');
    expect(monthKey('19..05.25')).toBeNull();
    expect(monthKey('2025-13-01')).toBeNull();
    expect(monthKey('2019-01-01')).toBeNull();
    expect(monthRange('2024-11', '2025-02')).toEqual([
      '2024-11',
      '2024-12',
      '2025-01',
      '2025-02',
    ]);
  });

  it('группирует назначения платежей', () => {
    const grouped = groupPaymentPurposes([
      { name: 'Аванс (трехсторонний)', count: 1, sum: 100 },
      { name: 'Оплата по УПД №1', count: 2, sum: 50 },
      { name: 'Акт выполненных работ', count: 1, sum: 25 },
      { name: 'КС за октябрь', count: 1, sum: 10 },
      { name: 'Прочее', count: 1, sum: 5 },
    ]);
    expect(grouped.map((entry) => entry.name)).toEqual(['Авансы', 'УПД', 'Акты', 'КС', 'Прочие']);
    expect(grouped[0]).toEqual({ name: 'Авансы', count: 1, sum: 100 });
  });

  it('buildSummary считает агрегаты и учитывает только priced-договоры', () => {
    const contracts = [
      { idA: 1, cost: 100, statusA: 'законтрактован', object: 'A' },
      { idA: 2, cost: 0, statusA: 'законтрактован', object: 'B' },
    ];
    const ks2 = [
      { idA: 1, sumKs: 40, status: 'Оплачено', dateKs: '2025-01-10' },
      { idA: 1, sumKs: 10, status: 'Ожидаем КС', dateKs: '2025-02-01' },
      { idA: 2, sumKs: 999, status: 'Оплачено', dateKs: '2025-01-10' },
    ];
    const upd = [{ idA: 1, sumUpd: 15, dateUpd: '2025-01-11' }];
    const oplaty = [
      { idA: 1, amount: 30, purpose: 'Аванс', date: '2025-01-15' },
      { idA: null, amount: 500, purpose: 'Аванс', date: '2025-01-15' },
    ];
    const summary = buildSummary({ contracts, ks2, upd, oplaty, meta: { exportedAt: 'x' } });

    expect(summary.sourceExportedAt).toBe('x');
    expect(Object.keys(summary.contracts)).toEqual(['1']);
    expect(summary.contracts['1']).toEqual({
      k: [2, 50, 1, 40, 0, 0, 1, 0],
      u: [1, 15],
      o: [1, 30],
    });
    expect(summary.ks2Statuses.map((entry) => [entry.status, entry.count])).toEqual([
      ['Ожидаем КС', 1],
      ['Оплачено', 1],
    ]);
    expect(summary.monthly['2025-01']).toEqual([30, 1]);
    expect(summary.monthlyClosures['2025-01']).toEqual([40, 15]);
    expect(summary.paymentPurposes).toEqual([{ name: 'Аванс', count: 1, sum: 30 }]);
  });
});
