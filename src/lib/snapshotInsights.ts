import type { SnapshotDataset } from '../data/source';
import type { DogovorRow, OplataRow } from '../types/qiurk';
import { stripLinks } from './links';

const PAYMENT_CATEGORIES = ['Авансы', 'УПД', 'Акты', 'КС', 'Прочие'] as const;
export type PaymentCategory = (typeof PAYMENT_CATEGORIES)[number];

export interface ExcludedContractsStats {
  count: number;
  cost: number;
  paid: number;
}

export interface ExcludedPaymentsStats {
  count: number;
  sum: number;
}

export interface SnapshotMovement {
  addedContracts: ExcludedContractsStats;
  removedContracts: ExcludedContractsStats;
  addedPayments: ExcludedPaymentsStats;
  removedPayments: ExcludedPaymentsStats;
}

export interface PaymentStructureRow {
  category: PaymentCategory;
  baseCount: number;
  baseSum: number;
  compareCount: number;
  compareSum: number;
  deltaCount: number;
  deltaSum: number;
}

export interface PaymentStructure {
  rows: PaymentStructureRow[];
  baseTotal: number;
  compareTotal: number;
}

export interface ContractAmountAnomaly {
  key: string;
  title: string;
  detail: string;
  field: 'cost' | 'paid';
  fieldLabel: string;
  baseValue: number;
  compareValue: number;
  delta: number;
  percent: number | null;
}

function latestContractRows(contracts: readonly DogovorRow[]): Map<number, DogovorRow> {
  const map = new Map<number, DogovorRow>();
  for (const row of contracts) {
    const existing = map.get(row.idA);
    if (!existing || row.idH > existing.idH) map.set(row.idA, row);
  }
  return map;
}

function paymentKey(row: OplataRow): string {
  return `${row.idH ?? ''}|${row.idA ?? ''}|${row.date}|${row.amount ?? ''}|${row.purpose}`;
}

function contractTitle(row: DogovorRow): string {
  return stripLinks(row.contract).trim() || row.work.trim() || 'Договор без названия';
}

function contractDetail(row: DogovorRow): string {
  return (
    [row.object, row.contractor, row.work].filter(Boolean).join(' · ') || 'Реквизиты не указаны'
  );
}

export function classifyPaymentPurpose(purpose: string): PaymentCategory {
  const normalized = (purpose || '').trim().toLowerCase();
  if (normalized.startsWith('аванс')) return 'Авансы';
  if (normalized.includes('упд')) return 'УПД';
  if (normalized.startsWith('акт')) return 'Акты';
  if (normalized === 'кс' || normalized.startsWith('кс ')) return 'КС';
  return 'Прочие';
}

export function buildSnapshotMovement(
  base: SnapshotDataset,
  compare: SnapshotDataset,
): SnapshotMovement {
  const beforeContracts = latestContractRows(base.contracts);
  const afterContracts = latestContractRows(compare.contracts);

  const addedContracts: ExcludedContractsStats = { count: 0, cost: 0, paid: 0 };
  const removedContracts: ExcludedContractsStats = { count: 0, cost: 0, paid: 0 };

  for (const [idA, row] of afterContracts) {
    if (beforeContracts.has(idA)) continue;
    addedContracts.count++;
    addedContracts.cost += row.cost ?? 0;
    addedContracts.paid += row.paid ?? 0;
  }
  for (const [idA, row] of beforeContracts) {
    if (afterContracts.has(idA)) continue;
    removedContracts.count++;
    removedContracts.cost += row.cost ?? 0;
    removedContracts.paid += row.paid ?? 0;
  }

  const beforePayments = new Set(base.related.oplaty.map(paymentKey));
  const afterPayments = new Set(compare.related.oplaty.map(paymentKey));
  const addedPayments: ExcludedPaymentsStats = { count: 0, sum: 0 };
  const removedPayments: ExcludedPaymentsStats = { count: 0, sum: 0 };

  for (const row of compare.related.oplaty) {
    if (beforePayments.has(paymentKey(row))) continue;
    addedPayments.count++;
    addedPayments.sum += row.amount ?? 0;
  }
  for (const row of base.related.oplaty) {
    if (afterPayments.has(paymentKey(row))) continue;
    removedPayments.count++;
    removedPayments.sum += row.amount ?? 0;
  }

  return { addedContracts, removedContracts, addedPayments, removedPayments };
}

export function buildPaymentStructureComparison(
  base: SnapshotDataset,
  compare: SnapshotDataset,
): PaymentStructure {
  const emptyBuckets = (): Record<
    PaymentCategory,
    { count: number; sum: number }
  > => ({
    Авансы: { count: 0, sum: 0 },
    УПД: { count: 0, sum: 0 },
    Акты: { count: 0, sum: 0 },
    КС: { count: 0, sum: 0 },
    Прочие: { count: 0, sum: 0 },
  });

  const aggregate = (rows: readonly OplataRow[]) => {
    const buckets = emptyBuckets();
    let total = 0;
    for (const row of rows) {
      const category = classifyPaymentPurpose(row.purpose);
      const amount = row.amount ?? 0;
      buckets[category].count++;
      buckets[category].sum += amount;
      total += amount;
    }
    return { buckets, total };
  };

  const baseData = aggregate(base.related.oplaty);
  const compareData = aggregate(compare.related.oplaty);

  const rows = PAYMENT_CATEGORIES.map((category) => {
    const baseBucket = baseData.buckets[category];
    const compareBucket = compareData.buckets[category];
    return {
      category,
      baseCount: baseBucket.count,
      baseSum: baseBucket.sum,
      compareCount: compareBucket.count,
      compareSum: compareBucket.sum,
      deltaCount: compareBucket.count - baseBucket.count,
      deltaSum: compareBucket.sum - baseBucket.sum,
    };
  }).filter((row) => row.baseCount > 0 || row.compareCount > 0);

  return {
    rows,
    baseTotal: baseData.total,
    compareTotal: compareData.total,
  };
}

export function buildContractAmountAnomalies(
  base: SnapshotDataset,
  compare: SnapshotDataset,
  limit = 10,
): ContractAmountAnomaly[] {
  const before = latestContractRows(base.contracts);
  const after = latestContractRows(compare.contracts);
  const result: ContractAmountAnomaly[] = [];

  for (const [idA, afterRow] of after) {
    const beforeRow = before.get(idA);
    if (!beforeRow) continue;
    for (const field of ['cost', 'paid'] as const) {
      const baseValue = beforeRow[field] ?? 0;
      const compareValue = afterRow[field] ?? 0;
      const delta = compareValue - baseValue;
      if (delta === 0) continue;
      const percent = baseValue !== 0 ? (delta / Math.abs(baseValue)) * 100 : null;
      if (Math.abs(delta) < 100_000 && (percent === null || Math.abs(percent) < 20)) continue;
      result.push({
        key: `${idA}-${field}`,
        title: contractTitle(afterRow),
        detail: contractDetail(afterRow),
        field,
        fieldLabel: field === 'cost' ? 'Сумма договора' : 'Оплачено',
        baseValue,
        compareValue,
        delta,
        percent,
      });
    }
  }

  return result
    .sort(
      (a, b) =>
        Math.abs(b.delta) - Math.abs(a.delta) ||
        Math.abs(b.percent ?? 0) - Math.abs(a.percent ?? 0),
    )
    .slice(0, limit);
}
