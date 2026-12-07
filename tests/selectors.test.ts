import { describe, expect, it } from 'vitest';
import {
  countByStatus,
  computeKpi,
  filterContracts,
  monthlyPayments,
  summarizeKs2Statuses,
  topCategories,
  uniqueValues,
} from '../src/data/selectors';
import type { DogovorRow, RelatedData } from '../src/types/qiurk';

function makeRow(overrides: Partial<DogovorRow>): DogovorRow {
  return {
    idA: 1,
    idH: 1,
    object: 'Минск',
    work: 'Работы',
    contractor: 'ООО Альфа',
    contract: 'Д-1',
    date: '2024-01-01',
    cost: 100,
    report: '',
    statusWork: '',
    statusA: 'законтрактован',
    paid: 0,
    ...overrides,
  };
}

const rows: DogovorRow[] = [
  makeRow({ idA: 1, idH: 1, cost: 100, paid: 40 }),
  makeRow({ idA: 2, idH: 2, object: 'Омск', contractor: 'ООО Бета', cost: 200, paid: 100 }),
  makeRow({ idA: 3, idH: 3, contract: 'Д-3', cost: 50, paid: 10, statusA: 'переподписан' }),
  makeRow({ idA: 4, idH: 4, contract: 'Д-4', cost: 10, paid: 0, statusA: 'расторгнут' }),
];

const related: RelatedData = {
  ks2: [
    { idA: 1, idH: 1, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, ksNum: '1', dateKs: '2024-01-01', sumKs: 30, idStatus: '', payment: '', status: 'Оплачено' },
    { idA: 1, idH: 2, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, ksNum: '2', dateKs: '2024-02-01', sumKs: 20, idStatus: '', payment: '', status: 'В работе' },
    { idA: 2, idH: 3, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, ksNum: '3', dateKs: '2024-03-01', sumKs: 50, idStatus: '', payment: '', status: 'Ожидаем КС' },
    { idA: 9, idH: 9, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, ksNum: '4', dateKs: '2024-03-01', sumKs: 999, idStatus: '', payment: '', status: 'Оплачено' },
  ],
  upd: [
    { idA: 2, idH: 1, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, updNum: '1', dateUpd: '2024-01-01', sumUpd: 25 },
    { idA: 9, idH: 2, object: '', work: '', contractor: '', contract: '', dateBase: '', cost: null, updNum: '2', dateUpd: '2024-01-01', sumUpd: 999 },
  ],
  go: [
    { idA: 1, idH: 1, report: '', reportA: '', statusWork: '', dateReport: '' },
    { idA: 2, idH: 2, report: '', reportA: '', statusWork: '', dateReport: '' },
    { idA: 2, idH: 3, report: '', reportA: '', statusWork: '', dateReport: '' },
    { idA: 9, idH: 4, report: '', reportA: '', statusWork: '', dateReport: '' },
  ],
  oplaty: [
    { idA: 1, idH: 1, date: '2024-01-15', amount: 10, purpose: 'Аванс', status: 'Оплачено', contractor: '', object: '' },
    { idA: 1, idH: 2, date: '2024-03-01', amount: 5, purpose: 'Аванс', status: 'Оплачено', contractor: '', object: '' },
    { idA: 9, idH: 3, date: '2024-02-01', amount: 100, purpose: 'Аванс', status: 'Оплачено', contractor: '', object: '' },
    { idA: 1, idH: 4, date: 'не дата', amount: 1000, purpose: 'Аванс', status: 'Оплачено', contractor: '', object: '' },
  ],
};

describe('filterContracts', () => {
  it('фильтрует по статусу, объекту, подрядчику и поиску', () => {
    expect(
      filterContracts(rows, { search: '', object: '', contractor: '', status: 'active' }).map(
        (row) => row.idA,
      ),
    ).toEqual([1, 2]);

    expect(
      filterContracts(rows, { search: 'омск', object: '', contractor: '', status: 'all' }).map(
        (row) => row.idA,
      ),
    ).toEqual([2]);

    expect(
      filterContracts(rows, { search: 'д-3', object: '', contractor: '', status: 'all' }).map(
        (row) => row.idA,
      ),
    ).toEqual([3]);

    expect(
      filterContracts(rows, {
        search: '',
        object: 'Минск',
        contractor: 'ООО Альфа',
        status: 'active',
      }).map((row) => row.idA),
    ).toEqual([1]);
  });
});

describe('countByStatus', () => {
  it('считает группы и общее число строк', () => {
    expect(countByStatus(rows)).toEqual({
      total: 4,
      active: 2,
      're-signed': 1,
      terminated: 1,
      other: 0,
    });
  });
});

describe('uniqueValues', () => {
  it('возвращает уникальные значения в алфавитном порядке', () => {
    expect(uniqueValues(rows, 'object')).toEqual(['Минск', 'Омск']);
    expect(uniqueValues(rows, 'contractor')).toEqual(['ООО Альфа', 'ООО Бета']);
  });
});

describe('computeKpi', () => {
  const kpi = computeKpi(rows, related);

  it('считает договоры и суммы только по законтрактованным строкам', () => {
    expect(kpi.totalRows).toBe(4);
    expect(kpi.uniqueContracts).toBe(4);
    expect(kpi.contracted).toBe(2);
    expect(kpi.contractedUnique).toBe(2);
    expect(kpi.reSigned).toBe(1);
    expect(kpi.terminated).toBe(1);
    expect(kpi.contractedCost).toBe(300);
    expect(kpi.contractedPaid).toBe(140);
    expect(kpi.paidShare).toBeCloseTo(46.67, 1);
    expect(kpi.reSignedShare).toBe(25);
  });

  it('агрегирует связанные документы только по активным id A', () => {
    expect(kpi.ks2Count).toBe(3);
    expect(kpi.ks2Sum).toBe(100);
    expect(kpi.ks2PaidCount).toBe(1);
    expect(kpi.ks2PaidSum).toBe(30);
    expect(kpi.ks2WorkCount).toBe(1);
    expect(kpi.ks2WorkSum).toBe(20);
    expect(kpi.ks2Awaiting).toBe(1);
    expect(kpi.updCount).toBe(1);
    expect(kpi.updSum).toBe(25);
    expect(kpi.goCount).toBe(3);
    expect(kpi.goUniqueContracts).toBe(2);
    expect(kpi.goShare).toBe(100);
    expect(kpi.closureShare).toBeCloseTo(41.67, 1);
    expect(kpi.remainder).toBe(175);
  });
});

describe('monthlyPayments', () => {
  it('заполняет пропущенные месяцы и игнорирует чужие id A', () => {
    expect(monthlyPayments(new Set([1]), related.oplaty)).toEqual([
      { key: '2024-01', label: 'янв 2024', amount: 10, count: 1 },
      { key: '2024-02', label: 'фев 2024', amount: 0, count: 0 },
      { key: '2024-03', label: 'мар 2024', amount: 5, count: 1 },
    ]);
  });
});

describe('summarizeKs2Statuses', () => {
  it('считает доли по количеству и сумме', () => {
    const summary = summarizeKs2Statuses(new Set([1, 2]), related.ks2);
    expect(summary.totalCount).toBe(3);
    expect(summary.totalSum).toBe(100);

    const byStatus = new Map(summary.entries.map((entry) => [entry.status, entry]));
    expect(byStatus.get('Оплачено')?.countShare).toBeCloseTo(33.33, 1);
    expect(byStatus.get('Оплачено')?.sumShare).toBeCloseTo(30, 5);
    expect(byStatus.get('Ожидаем КС')?.countShare).toBeCloseTo(33.33, 1);
    expect(byStatus.get('Ожидаем КС')?.sumShare).toBeCloseTo(50, 5);
  });

  it('объединяет статусы, отличающиеся регистром и пробелами', () => {
    const base = related.ks2[0];
    const rows = [
      { ...base, status: 'Оплачено', sumKs: 10 },
      { ...base, status: ' оплачено ', sumKs: 20 },
      { ...base, status: 'ОПЛАТЧЕНО', sumKs: 30 },
    ];

    const summary = summarizeKs2Statuses(new Set([1]), rows);

    expect(summary.entries).toHaveLength(2);
    expect(summary.totalCount).toBe(3);
    expect(summary.totalSum).toBe(60);

    const paid = summary.entries.find((entry) => entry.status === 'Оплачено');
    expect(paid?.count).toBe(2);
    expect(paid?.sum).toBe(30);
  });
});

describe('topCategories', () => {
  it('сортирует по сумме и учитывает только законтрактованные строки', () => {
    expect(topCategories(rows, 'object', 5)).toEqual([
      { name: 'Омск', value: 200, count: 1 },
      { name: 'Минск', value: 100, count: 1 },
    ]);
  });
});
