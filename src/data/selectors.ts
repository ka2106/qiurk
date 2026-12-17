import { formatMonth } from '../lib/format';
import { statusGroupOf, statusKey, statusLabel, type StatusGroup } from '../lib/status';
import type { DogovorRow, OplataRow, QiurkSummary, RelatedData } from '../types/qiurk';
import {
  aggregatePaymentPurposes as aggregatePurposesShared,
  classifyKs2Status,
  groupPaymentPurposes as groupPurposesShared,
  monthKey,
  monthRange,
  type PaymentPurposeEntry,
} from './domain.mjs';

export interface ContractFilters {
  search: string;
  objects: string[];
  contractors: string[];
  works: string[];
  status: StatusGroup;
  dateFrom: string;
  dateTo: string;
  costFrom: string;
  costTo: string;
}

export const EMPTY_FILTERS: ContractFilters = {
  search: '',
  objects: [],
  contractors: [],
  works: [],
  status: 'active',
  dateFrom: '',
  dateTo: '',
  costFrom: '',
  costTo: '',
};

export interface StatusCounts {
  total: number;
  active: number;
  're-signed': number;
  terminated: number;
  other: number;
}

const searchIndex = new WeakMap<DogovorRow, string>();

function searchBlob(row: DogovorRow): string {
  let blob = searchIndex.get(row);
  if (!blob) {
    blob = [row.idA, row.idH, row.object, row.work, row.contract, row.contractor]
      .join(' ')
      .toLowerCase();
    searchIndex.set(row, blob);
  }
  return blob;
}

export function isPricedContract(row: DogovorRow): boolean {
  return row.cost !== null && row.cost > 0;
}

function parseNumberFilter(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function filterContracts(rows: DogovorRow[], filters: ContractFilters): DogovorRow[] {
  const query = filters.search.trim().toLowerCase();
  const costFrom = parseNumberFilter(filters.costFrom);
  const costTo = parseNumberFilter(filters.costTo);
  const hasDateFilter = Boolean(filters.dateFrom.trim() || filters.dateTo.trim());

  return rows.filter((row) => {
    if (!isPricedContract(row)) return false;
    if (filters.objects.length > 0 && !filters.objects.includes(row.object)) return false;
    if (filters.contractors.length > 0 && !filters.contractors.includes(row.contractor)) return false;
    if (filters.works.length > 0 && !filters.works.includes(row.work)) return false;
    if (filters.status !== 'all' && statusGroupOf(row.statusA) !== filters.status) return false;

    if (hasDateFilter) {
      const date = /^\d{4}-\d{2}-\d{2}/.test(row.date) ? row.date.slice(0, 10) : '';
      if (!date) return false;
      const from = filters.dateFrom.trim();
      const to = filters.dateTo.trim();
      if (from && date < from) return false;
      if (to && date > to) return false;
    }

    const cost = row.cost ?? 0;
    if (costFrom !== null && cost < costFrom) return false;
    if (costTo !== null && cost > costTo) return false;

    if (query && !searchBlob(row).includes(query)) return false;
    return true;
  });
}

export interface TableRowStats {
  contracts: number;
  contractors: number;
  objects: number;
  works: number;
}

export function summarizeTableRows(rows: DogovorRow[]): TableRowStats {
  const contracts = new Set<number>();
  const contractors = new Set<string>();
  const objects = new Set<string>();
  const works = new Set<string>();

  for (const row of rows) {
    contracts.add(row.idA);
    if (row.contractor) contractors.add(row.contractor);
    if (row.object) objects.add(row.object);
    if (row.work) works.add(row.work);
  }

  return {
    contracts: contracts.size,
    contractors: contractors.size,
    objects: objects.size,
    works: works.size,
  };
}

export function countByStatus(rows: DogovorRow[]): StatusCounts {
  const counts: StatusCounts = {
    total: 0,
    active: 0,
    're-signed': 0,
    terminated: 0,
    other: 0,
  };

  for (const row of rows) {
    if (!isPricedContract(row)) continue;
    counts.total++;
    counts[statusGroupOf(row.statusA)]++;
  }

  return counts;
}

export function uniqueValues(
  rows: DogovorRow[],
  key: 'object' | 'contractor' | 'work',
): string[] {
  const values = new Set<string>();

  for (const row of rows) {
    if (!isPricedContract(row)) continue;
    if (row[key]) values.add(row[key]);
  }

  return [...values].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function contractedIds(rows: DogovorRow[]): Set<number> {
  const ids = new Set<number>();

  for (const row of rows) {
    if (isPricedContract(row) && statusGroupOf(row.statusA) === 'active') ids.add(row.idA);
  }

  return ids;
}

export interface KpiSummary {
  totalRows: number;
  uniqueContracts: number;
  contracted: number;
  contractedUnique: number;
  terminated: number;
  other: number;
  contractedCost: number;
  contractedPaid: number;
  paidShare: number;
  ks2Count: number;
  ks2Sum: number;
  ks2PaidCount: number;
  ks2PaidSum: number;
  ks2WorkCount: number;
  ks2WorkSum: number;
  ks2Awaiting: number;
  ks2Cancelled: number;
  updCount: number;
  updSum: number;
  closedSum: number;
  closureShare: number;
  remainder: number;
  workKinds: number;
  objectCount: number;
  contractorCount: number;
}

export const EMPTY_KPI: KpiSummary = {
  totalRows: 0,
  uniqueContracts: 0,
  contracted: 0,
  contractedUnique: 0,
  terminated: 0,
  other: 0,
  contractedCost: 0,
  contractedPaid: 0,
  paidShare: 0,
  ks2Count: 0,
  ks2Sum: 0,
  ks2PaidCount: 0,
  ks2PaidSum: 0,
  ks2WorkCount: 0,
  ks2WorkSum: 0,
  ks2Awaiting: 0,
  ks2Cancelled: 0,
  updCount: 0,
  updSum: 0,
  closedSum: 0,
  closureShare: 0,
  remainder: 0,
  workKinds: 0,
  objectCount: 0,
  contractorCount: 0,
};

export function computeKpi(rows: DogovorRow[], related: RelatedData): KpiSummary {
  const activeIds = new Set<number>();
  const uniqueIds = new Set<number>();
  const works = new Set<string>();
  const objects = new Set<string>();
  const contractors = new Set<string>();

  let contracted = 0;
  let terminated = 0;
  let other = 0;
  let contractedCost = 0;
  let contractedPaid = 0;
  const eligibleRows = rows.filter(isPricedContract);

  for (const row of eligibleRows) {
    uniqueIds.add(row.idA);
    const group = statusGroupOf(row.statusA);

    if (group === 'active') {
      contracted++;
      activeIds.add(row.idA);
      contractedCost += row.cost ?? 0;
      contractedPaid += row.paid ?? 0;
      if (row.work) works.add(row.work);
      if (row.object) objects.add(row.object);
      if (row.contractor) contractors.add(row.contractor);
    } else if (group === 'terminated') {
      terminated++;
    } else if (group === 'other') {
      other++;
    }
  }

  let ks2Count = 0;
  let ks2Sum = 0;
  let ks2PaidCount = 0;
  let ks2PaidSum = 0;
  let ks2WorkCount = 0;
  let ks2WorkSum = 0;
  let ks2Awaiting = 0;
  let ks2Cancelled = 0;
  let updCount = 0;
  let updSum = 0;

  for (const row of related.ks2) {
    if (!activeIds.has(row.idA)) continue;

    ks2Count++;
    const sum = row.sumKs ?? 0;
    ks2Sum += sum;

    const bucket = classifyKs2Status(row.status);
    if (bucket === 'paid') {
      ks2PaidCount++;
      ks2PaidSum += sum;
    } else if (bucket === 'awaiting') {
      ks2Awaiting++;
    } else if (bucket === 'termination') {
      ks2Cancelled++;
    } else {
      ks2WorkCount++;
      ks2WorkSum += sum;
    }
  }

  for (const row of related.upd) {
    if (!activeIds.has(row.idA)) continue;
    updCount++;
    updSum += row.sumUpd ?? 0;
  }

  const totalRows = eligibleRows.length;
  const closedSum = ks2Sum + updSum;

  return {
    totalRows,
    uniqueContracts: uniqueIds.size,
    contracted,
    contractedUnique: activeIds.size,
    terminated,
    other,
    contractedCost,
    contractedPaid,
    paidShare: contractedCost > 0 ? (contractedPaid / contractedCost) * 100 : 0,
    ks2Count,
    ks2Sum,
    ks2PaidCount,
    ks2PaidSum,
    ks2WorkCount,
    ks2WorkSum,
    ks2Awaiting,
    ks2Cancelled,
    updCount,
    updSum,
    closedSum,
    closureShare: contractedPaid > 0 ? (closedSum / contractedPaid) * 100 : 0,
    remainder: contractedPaid - closedSum,
    workKinds: works.size,
    objectCount: objects.size,
    contractorCount: contractors.size,
  };
}

export function computeKpiFromSummary(rows: DogovorRow[], summary: QiurkSummary): KpiSummary {
  const activeIds = new Set<number>();
  const uniqueIds = new Set<number>();
  const works = new Set<string>();
  const objects = new Set<string>();
  const contractors = new Set<string>();

  let contracted = 0;
  let terminated = 0;
  let other = 0;
  let contractedCost = 0;
  let contractedPaid = 0;
  const eligibleRows = rows.filter(isPricedContract);

  for (const row of eligibleRows) {
    uniqueIds.add(row.idA);
    const group = statusGroupOf(row.statusA);

    if (group === 'active') {
      contracted++;
      activeIds.add(row.idA);
      contractedCost += row.cost ?? 0;
      contractedPaid += row.paid ?? 0;
      if (row.work) works.add(row.work);
      if (row.object) objects.add(row.object);
      if (row.contractor) contractors.add(row.contractor);
    } else if (group === 'terminated') {
      terminated++;
    } else if (group === 'other') {
      other++;
    }
  }

  let ks2Count = 0;
  let ks2Sum = 0;
  let ks2PaidCount = 0;
  let ks2PaidSum = 0;
  let ks2WorkCount = 0;
  let ks2WorkSum = 0;
  let ks2Awaiting = 0;
  let ks2Cancelled = 0;
  let updCount = 0;
  let updSum = 0;

  for (const idA of activeIds) {
    const aggregate = summary.contracts[String(idA)];
    if (!aggregate) continue;

    const [kCount, kSum, kPaidCount, kPaidSum, kWorkCount, kWorkSum, kAwaiting, kCancelled] =
      aggregate.k;

    ks2Count += kCount;
    ks2Sum += kSum;
    ks2PaidCount += kPaidCount;
    ks2PaidSum += kPaidSum;
    ks2WorkCount += kWorkCount;
    ks2WorkSum += kWorkSum;
    ks2Awaiting += kAwaiting;
    ks2Cancelled += kCancelled;

    updCount += aggregate.u[0];
    updSum += aggregate.u[1];
  }

  const totalRows = eligibleRows.length;
  const closedSum = ks2Sum + updSum;

  return {
    totalRows,
    uniqueContracts: uniqueIds.size,
    contracted,
    contractedUnique: activeIds.size,
    terminated,
    other,
    contractedCost,
    contractedPaid,
    paidShare: contractedCost > 0 ? (contractedPaid / contractedCost) * 100 : 0,
    ks2Count,
    ks2Sum,
    ks2PaidCount,
    ks2PaidSum,
    ks2WorkCount,
    ks2WorkSum,
    ks2Awaiting,
    ks2Cancelled,
    updCount,
    updSum,
    closedSum,
    closureShare: contractedPaid > 0 ? (closedSum / contractedPaid) * 100 : 0,
    remainder: contractedPaid - closedSum,
    workKinds: works.size,
    objectCount: objects.size,
    contractorCount: contractors.size,
  };
}

export interface EntitySummaryRow {
  name: string;
  contracts: number;
  cost: number;
  paid: number;
  closedSum: number;
  paidShare: number;
  closureShare: number;
  remainder: number;
}

export function aggregateByEntity(
  rows: DogovorRow[],
  key: 'object' | 'contractor',
  summary: QiurkSummary,
): EntitySummaryRow[] {
  const groups = new Map<string, { name: string; ids: Set<number>; cost: number; paid: number }>();

  for (const row of rows) {
    if (!isPricedContract(row) || statusGroupOf(row.statusA) !== 'active') continue;

    const name = (row[key] || 'Без названия').trim() || 'Без названия';
    const group = groups.get(name) ?? { name, ids: new Set<number>(), cost: 0, paid: 0 };
    group.cost += row.cost ?? 0;
    group.paid += row.paid ?? 0;
    group.ids.add(row.idA);
    groups.set(name, group);
  }

  return [...groups.values()]
    .map((group) => {
      let closedSum = 0;
      for (const idA of group.ids) {
        const aggregate = summary.contracts[String(idA)];
        if (aggregate) closedSum += (aggregate.k?.[1] ?? 0) + (aggregate.u?.[1] ?? 0);
      }

      return {
        name: group.name,
        contracts: group.ids.size,
        cost: group.cost,
        paid: group.paid,
        closedSum,
        paidShare: group.cost > 0 ? (group.paid / group.cost) * 100 : 0,
        closureShare: group.paid > 0 ? (closedSum / group.paid) * 100 : 0,
        remainder: group.paid - closedSum,
      };
    })
    .sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name, 'ru'));
}

export interface MonthlyPoint {
  key: string;
  label: string;
  amount: number;
  count: number;
}

export interface MonthlyClosurePoint {
  key: string;
  label: string;
  ks2: number;
  upd: number;
  total: number;
}

export function monthlyClosures(
  activeIds: Set<number>,
  ks2Rows: RelatedData['ks2'],
  updRows: RelatedData['upd'],
): MonthlyClosurePoint[] {
  const buckets = new Map<string, { ks2: number; upd: number }>();

  for (const row of ks2Rows) {
    if (!activeIds.has(row.idA)) continue;
    const key = monthKey(row.dateKs);
    if (!key) continue;
    const bucket = buckets.get(key) ?? { ks2: 0, upd: 0 };
    bucket.ks2 += row.sumKs ?? 0;
    buckets.set(key, bucket);
  }
  for (const row of updRows) {
    if (!activeIds.has(row.idA)) continue;
    const key = monthKey(row.dateUpd);
    if (!key) continue;
    const bucket = buckets.get(key) ?? { ks2: 0, upd: 0 };
    bucket.upd += row.sumUpd ?? 0;
    buckets.set(key, bucket);
  }

  if (buckets.size === 0) return [];
  const keys = [...buckets.keys()].sort();
  return monthRange(keys[0], keys[keys.length - 1]).map((key) => {
    const bucket = buckets.get(key);
    const ks2 = bucket?.ks2 ?? 0;
    const upd = bucket?.upd ?? 0;
    return { key, label: formatMonth(key), ks2, upd, total: ks2 + upd };
  });
}

export function monthlyClosuresFromSummary(summary: QiurkSummary): MonthlyClosurePoint[] {
  const closures = summary.monthlyClosures ?? {};
  const keys = Object.keys(closures).sort();
  if (keys.length === 0) return [];
  return monthRange(keys[0], keys[keys.length - 1]).map((key) => {
    const bucket = closures[key];
    const ks2 = bucket?.[0] ?? 0;
    const upd = bucket?.[1] ?? 0;
    return { key, label: formatMonth(key), ks2, upd, total: ks2 + upd };
  });
}

export type { PaymentPurposeEntry };

export function aggregatePaymentPurposes(
  activeIds: Set<number>,
  rows: OplataRow[],
): PaymentPurposeEntry[] {
  return aggregatePurposesShared(activeIds, rows);
}

export function paymentPurposesFromSummary(summary: QiurkSummary): PaymentPurposeEntry[] {
  return (summary.paymentPurposes ?? []).map((entry) => ({
    name: entry.name,
    count: entry.count,
    sum: entry.sum,
  }));
}

export function groupPaymentPurposes(entries: PaymentPurposeEntry[]): PaymentPurposeEntry[] {
  return groupPurposesShared(entries);
}

export function monthlyPayments(activeIds: Set<number>, rows: OplataRow[]): MonthlyPoint[] {
  const buckets = new Map<string, { amount: number; count: number }>();

  for (const row of rows) {
    if (row.idA === null || !activeIds.has(row.idA)) continue;

    const key = monthKey(row.date);
    if (!key) continue;

    const bucket = buckets.get(key) ?? { amount: 0, count: 0 };
    bucket.amount += row.amount ?? 0;
    bucket.count++;
    buckets.set(key, bucket);
  }

  if (buckets.size === 0) return [];

  const keys = [...buckets.keys()].sort();

  return monthRange(keys[0], keys[keys.length - 1]).map((key) => {
    const bucket = buckets.get(key);
    return {
      key,
      label: formatMonth(key),
      amount: bucket?.amount ?? 0,
      count: bucket?.count ?? 0,
    };
  });
}

export function monthlyPaymentsFromSummary(summary: QiurkSummary): MonthlyPoint[] {
  const keys = Object.keys(summary.monthly).sort();
  if (keys.length === 0) return [];

  return monthRange(keys[0], keys[keys.length - 1]).map((key) => {
    const bucket = summary.monthly[key];
    return {
      key,
      label: formatMonth(key),
      amount: bucket?.[0] ?? 0,
      count: bucket?.[1] ?? 0,
    };
  });
}

export interface Ks2StatusEntry {
  status: string;
  count: number;
  sum: number;
  countShare: number;
  sumShare: number;
}

export interface Ks2StatusSummary {
  entries: Ks2StatusEntry[];
  totalCount: number;
  totalSum: number;
}

export const EMPTY_KS2_SUMMARY: Ks2StatusSummary = {
  entries: [],
  totalCount: 0,
  totalSum: 0,
};

export function summarizeKs2Statuses(
  activeIds: Set<number>,
  rows: RelatedData['ks2'],
): Ks2StatusSummary {
  const groups = new Map<string, { label: string; count: number; sum: number }>();

  for (const row of rows) {
    if (!activeIds.has(row.idA)) continue;

    const key = statusKey(row.status);
    const group = groups.get(key) ?? {
      label: statusLabel(row.status),
      count: 0,
      sum: 0,
    };
    group.count++;
    group.sum += row.sumKs ?? 0;
    groups.set(key, group);
  }

  const totalCount = [...groups.values()].reduce((sum, group) => sum + group.count, 0);
  const totalSum = [...groups.values()].reduce((sum, group) => sum + group.sum, 0);

  const entries = [...groups.values()]
    .map((group) => ({
      status: group.label,
      count: group.count,
      sum: group.sum,
      countShare: totalCount > 0 ? (group.count / totalCount) * 100 : 0,
      sumShare: totalSum > 0 ? (group.sum / totalSum) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return { entries, totalCount, totalSum };
}

export function summarizeKs2StatusesFromSummary(summary: QiurkSummary): Ks2StatusSummary {
  const totalCount = summary.ks2Statuses.reduce((sum, entry) => sum + entry.count, 0);
  const totalSum = summary.ks2Statuses.reduce((sum, entry) => sum + entry.sum, 0);

  const entries = summary.ks2Statuses
    .map((entry) => ({
      status: entry.status,
      count: entry.count,
      sum: entry.sum,
      countShare: totalCount > 0 ? (entry.count / totalCount) * 100 : 0,
      sumShare: totalSum > 0 ? (entry.sum / totalSum) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return { entries, totalCount, totalSum };
}
