import { isPricedContract } from '../data/selectors';
import type { DogovorRow, OplataRow } from '../types/qiurk';
import { isAdvancePurpose } from './sectionStats';
import { statusGroupOf } from './status';

export function advanceShareByEntity(
  rows: DogovorRow[],
  payments: OplataRow[] | null,
  key: 'object' | 'contractor',
): Map<string, number> {
  const result = new Map<string, number>();
  if (!payments) return result;

  const advanceByIdA = new Map<number, number>();
  for (const payment of payments) {
    if (payment.idA === null || !isAdvancePurpose(payment.purpose)) continue;
    advanceByIdA.set(
      payment.idA,
      (advanceByIdA.get(payment.idA) ?? 0) + (payment.amount ?? 0),
    );
  }

  const costByName = new Map<string, number>();
  const advanceByName = new Map<string, number>();
  const idsByName = new Map<string, Set<number>>();
  for (const row of rows) {
    if (!isPricedContract(row) || statusGroupOf(row.statusA) !== 'active') continue;
    const name = (row[key] || 'Без названия').trim() || 'Без названия';
    costByName.set(name, (costByName.get(name) ?? 0) + (row.cost ?? 0));
    let ids = idsByName.get(name);
    if (!ids) {
      ids = new Set<number>();
      idsByName.set(name, ids);
    }
    if (!ids.has(row.idA)) {
      ids.add(row.idA);
      advanceByName.set(name, (advanceByName.get(name) ?? 0) + (advanceByIdA.get(row.idA) ?? 0));
    }
  }

  for (const [name, cost] of costByName) {
    result.set(name, cost > 0 ? ((advanceByName.get(name) ?? 0) / cost) * 100 : 0);
  }
  return result;
}

export function contractsLink(kind: 'object' | 'contractor', name: string): string {
  const key = kind === 'object' ? 'object' : 'contractor';
  return `/contracts?${key}=${encodeURIComponent(name)}`;
}

const costFilterFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export function formatCostFilter(value: string): string {
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isFinite(parsed) ? costFilterFormat.format(parsed) : value;
}
