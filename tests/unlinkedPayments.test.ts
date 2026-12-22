import { describe, expect, it } from 'vitest';
import {
  buildCanonicalLabels,
  filterUnlinkedRows,
  groupUnlinkedRows,
  normalizeEntityKey,
  summarizeUnlinkedLinks,
  toUnlinkedPaymentRow,
} from '../src/lib/unlinkedPayments';
import type { OplataRow } from '../src/types/qiurk';

function payment(overrides: Partial<OplataRow> = {}): OplataRow {
  return {
    idA: null,
    idH: null,
    date: '2025-09-02',
    amount: 1000,
    purpose: 'Аванс',
    status: 'Оплачено',
    contractor: 'ООО "Тест"',
    object: 'Омск',
    ...overrides,
  };
}

describe('unlinked payments', () => {
  it('нормализует названия контрагентов и собирает канонические подписи', () => {
    expect(normalizeEntityKey(' ООО «Тест» ')).toBe('ооо тест');
    const labels = buildCanonicalLabels([
      'ООО "Тест"',
      'ООО ТЕСТ',
      'ООО "Тест"',
      'ООО Агропарк – Инфраструктура',
      ' ООО Агропарк - Инфраструктура',
    ]);
    expect(labels.get('ооо тест')).toBe('ООО "Тест"');
    expect(labels.has('ооо агропарк - инфраструктура')).toBe(true);
    expect(labels.get('ооо тест')).not.toBe('ООО ТЕСТ');
  });

  it('определяет тип привязки и ищет по id и назначению', () => {
    const rows = [
      toUnlinkedPaymentRow(payment(), 0),
      toUnlinkedPaymentRow(
        payment({ idA: 123456, idH: 123456, contractor: 'АО Тест', object: 'Минск', purpose: 'Госпошлина' }),
        1,
      ),
    ];

    expect(rows[0].linkKind).toBe('noId');
    expect(rows[1].linkKind).toBe('notFound');
    expect(summarizeUnlinkedLinks(rows)).toEqual({
      noId: { count: 1, sum: 1000 },
      notFound: { count: 1, sum: 1000 },
    });

    expect(
      filterUnlinkedRows(rows, {
        objects: [],
        contractors: [],
        purposes: [],
        search: '123456',
        linkKind: '',
        year: '',
      }),
    ).toHaveLength(1);
    expect(
      filterUnlinkedRows(rows, {
        objects: ['минск'],
        contractors: [],
        purposes: ['Госпошлина'],
        search: '',
        linkKind: 'notFound',
        year: '2025',
      }),
    ).toHaveLength(1);
  });

  it('группирует по привязке, договору и подрядчику с сортировкой по сумме', () => {
    const rows = [
      toUnlinkedPaymentRow(payment({ amount: 500 }), 0),
      toUnlinkedPaymentRow(
        payment({ idA: 123, idH: 123, amount: 700, contractor: 'ООО "Тест"' }),
        1,
      ),
      toUnlinkedPaymentRow(
        payment({ idA: 999, idH: 999, amount: 200, contractor: 'ООО ТЕСТ' }),
        2,
      ),
    ];
    const labels = {
      contractor: buildCanonicalLabels(rows.map((row) => row.contractor)),
      object: buildCanonicalLabels(rows.map((row) => row.object)),
    };

    const byLink = groupUnlinkedRows(rows, 'linkKind', labels);
    expect(byLink.map((group) => [group.key, group.count, group.sum])).toEqual([
      ['notFound', 2, 900],
      ['noId', 1, 500],
    ]);

    const byContract = groupUnlinkedRows(rows, 'contract', labels);
    expect(byContract[0]).toMatchObject({ key: '123', label: 'ID 123', count: 1, sum: 700 });

    const byContractor = groupUnlinkedRows(rows, 'contractor', labels);
    expect(byContractor).toHaveLength(1);
    expect(byContractor[0]).toMatchObject({ count: 3, sum: 1400, detail: 'объектов: 1' });
  });
});
