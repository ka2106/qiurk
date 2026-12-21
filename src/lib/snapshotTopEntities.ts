import { aggregateByEntity, type EntitySummaryRow } from '../data/selectors';
import type { SnapshotDataset } from '../data/source';

export type CompareEntityMetric = 'cost' | 'paid' | 'closed' | 'remainder';
export type TopEntitySortMode = 'top' | 'growth' | 'drop';

export interface EntityChangeRow {
  name: string;
  contracts: number;
  value: number;
  baseValue: number;
  delta: number;
}

function metricValue(row: EntitySummaryRow, metric: CompareEntityMetric): number {
  if (metric === 'cost') return row.cost;
  if (metric === 'paid') return row.paid;
  if (metric === 'closed') return row.closedSum;
  return row.remainder;
}

export function buildTopEntityChanges(
  base: SnapshotDataset,
  compare: SnapshotDataset,
  key: 'object' | 'contractor',
  metric: CompareEntityMetric,
  mode: TopEntitySortMode = 'top',
  limit = 10,
): EntityChangeRow[] {
  const baseRows = aggregateByEntity(base.contracts, key, base.summary);
  const compareRows = aggregateByEntity(compare.contracts, key, compare.summary);
  const baseByName = new Map(baseRows.map((row) => [row.name, row]));

  const rows = compareRows.map((row) => {
    const previous = baseByName.get(row.name);
    const value = metricValue(row, metric);
    const baseValue = previous ? metricValue(previous, metric) : 0;
    return {
      name: row.name,
      contracts: row.contracts,
      value,
      baseValue,
      delta: value - baseValue,
    };
  });

  if (mode === 'growth') {
    return rows
      .filter((row) => row.delta > 0)
      .sort(
        (a, b) =>
          b.delta - a.delta ||
          b.value - a.value ||
          a.name.localeCompare(b.name, 'ru'),
      )
      .slice(0, limit);
  }
  if (mode === 'drop') {
    return rows
      .filter((row) => row.delta < 0)
      .sort(
        (a, b) =>
          a.delta - b.delta ||
          a.value - b.value ||
          a.name.localeCompare(b.name, 'ru'),
      )
      .slice(0, limit);
  }
  return rows
    .sort(
      (a, b) =>
        b.value - a.value ||
        Math.abs(b.delta) - Math.abs(a.delta) ||
        a.name.localeCompare(b.name, 'ru'),
    )
    .slice(0, limit);
}
