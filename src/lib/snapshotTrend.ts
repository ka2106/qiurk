import { computeKpiFromSummary } from '../data/selectors';
import type { DogovorRow, QiurkSummary } from '../types/qiurk';
import { formatDate } from './format';

export interface SnapshotTrendPoint {
  date: string;
  label: string;
  contractsCount: number;
  cost: number;
  paid: number;
  closed: number;
  remainder: number;
}

export function buildSnapshotTrendPoint(
  date: string,
  contracts: readonly DogovorRow[],
  summary: QiurkSummary,
): SnapshotTrendPoint {
  const kpi = computeKpiFromSummary([...contracts], summary);
  return {
    date,
    label: formatDate(date),
    contractsCount: kpi.contractedUnique,
    cost: kpi.contractedCost,
    paid: kpi.contractedPaid,
    closed: kpi.closedSum,
    remainder: kpi.remainder,
  };
}
