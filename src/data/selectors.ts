import { formatMonth } from '../lib/format';
import {
  KS2_STATUS,
  normalizeStatus,
  statusGroupOf,
  statusKey,
  statusLabel,
  type StatusGroup,
} from '../lib/status';
import type { DogovorRow, OplataRow, QiurkSummary, RelatedData } from '../types/qiurk';

export interface ContractFilters {
  search: string;
  object: string;
  contractor: string;
  status: StatusGroup;
}

export const EMPTY_FILTERS: ContractFilters = {
  search: '',
  object: '',
  contractor: '',
  status: 'all',
};

export interface StatusCounts {
  total: number;
  active: number;
  're-signed': number;
  terminated: number;
  other: number;
}

const KS2_PAID = normalizeStatus(KS2_STATUS.paid);
const KS2_AWAITING = normalizeStatus(KS2_STATUS.awaitingKs);
const KS2_TERMINATION = normalizeStatus(KS2_STATUS.termination);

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

export function filterContracts(rows: DogovorRow[], filters: ContractFilters): DogovorRow[] {
  const query = filters.search.trim().toLowerCase();

  return rows.filter((row) => {
    if (filters.object && row.object !== filters.object) return false;
    if (filters.contractor && row.contractor !== filters.contractor) return false;
    if (filters.status !== 'all' && statusGroupOf(row.statusA) !== filters.status) return false;
    if (query && !searchBlob(row).includes(query)) return false;
    return true;
  });
}

export function countByStatus(rows: DogovorRow[]): StatusCounts {
  const counts: StatusCounts = {
    total: rows.length,
    active: 0,
    're-signed': 0,
    terminated: 0,
    other: 0,
  };

  for (const row of rows) {
    counts[statusGroupOf(row.statusA)]++;
  }

  return counts;
}

export function uniqueValues(rows: DogovorRow[], key: 'object' | 'contractor'): string[] {
  const values = new Set<string>();

  for (const row of rows) {
    if (row[key]) values.add(row[key]);
  }

  return [...values].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function contractedIds(rows: DogovorRow[]): Set<number> {
  const ids = new Set<number>();

  for (const row of rows) {
    if (statusGroupOf(row.statusA) === 'active') ids.add(row.idA);
  }

  return ids;
}

export interface KpiSummary {
  totalRows: number;
  uniqueContracts: number;
  contracted: number;
  contractedUnique: number;
  reSigned: number;
  terminated: number;
  other: number;
  reSignedShare: number;
  contractedCost: number;
  contractedPaid: number;
  paidShare: number;
  goCount: number;
  goUniqueContracts: number;
  goShare: number;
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
  reSigned: 0,
  terminated: 0,
  other: 0,
  reSignedShare: 0,
  contractedCost: 0,
  contractedPaid: 0,
  paidShare: 0,
  goCount: 0,
  goUniqueContracts: 0,
  goShare: 0,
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
  let reSigned = 0;
  let terminated = 0;
  let other = 0;
  let contractedCost = 0;
  let contractedPaid = 0;

  for (const row of rows) {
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
    } else if (group === 're-signed') {
      reSigned++;
    } else if (group === 'terminated') {
      terminated++;
    } else {
      other++;
    }
  }

  let goCount = 0;
  const goIds = new Set<number>();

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

  for (const row of related.go) {
    if (!activeIds.has(row.idA)) continue;
    goCount++;
    goIds.add(row.idA);
  }

  for (const row of related.ks2) {
    if (!activeIds.has(row.idA)) continue;

    ks2Count++;
    const sum = row.sumKs ?? 0;
    ks2Sum += sum;

    const status = normalizeStatus(row.status);
    if (status === KS2_PAID) {
      ks2PaidCount++;
      ks2PaidSum += sum;
    } else if (status === KS2_AWAITING) {
      ks2Awaiting++;
    } else if (status === KS2_TERMINATION) {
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

  const totalRows = rows.length;
  const closedSum = ks2Sum + updSum;

  return {
    totalRows,
    uniqueContracts: uniqueIds.size,
    contracted,
    contractedUnique: activeIds.size,
    reSigned,
    terminated,
    other,
    reSignedShare: totalRows > 0 ? (reSigned / totalRows) * 100 : 0,
    contractedCost,
    contractedPaid,
    paidShare: contractedCost > 0 ? (contractedPaid / contractedCost) * 100 : 0,
    goCount,
    goUniqueContracts: goIds.size,
    goShare: activeIds.size > 0 ? (goIds.size / activeIds.size) * 100 : 0,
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
    closureShare: contractedCost > 0 ? (closedSum / contractedCost) * 100 : 0,
    remainder: contractedCost - closedSum,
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
  let reSigned = 0;
  let terminated = 0;
  let other = 0;
  let contractedCost = 0;
  let contractedPaid = 0;

  for (const row of rows) {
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
    } else if (group === 're-signed') {
      reSigned++;
    } else if (group === 'terminated') {
      terminated++;
    } else {
      other++;
    }
  }

  let goCount = 0;
  const goIds = new Set<number>();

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

    if (aggregate.g > 0) {
      goCount += aggregate.g;
      goIds.add(idA);
    }

    updCount += aggregate.u[0];
    updSum += aggregate.u[1];
  }

  const totalRows = rows.length;
  const closedSum = ks2Sum + updSum;

  return {
    totalRows,
    uniqueContracts: uniqueIds.size,
    contracted,
    contractedUnique: activeIds.size,
    reSigned,
    terminated,
    other,
    reSignedShare: totalRows > 0 ? (reSigned / totalRows) * 100 : 0,
    contractedCost,
    contractedPaid,
    paidShare: contractedCost > 0 ? (contractedPaid / contractedCost) * 100 : 0,
    goCount,
    goUniqueContracts: goIds.size,
    goShare: activeIds.size > 0 ? (goIds.size / activeIds.size) * 100 : 0,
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
    closureShare: contractedCost > 0 ? (closedSum / contractedCost) * 100 : 0,
    remainder: contractedCost - closedSum,
    workKinds: works.size,
    objectCount: objects.size,
    contractorCount: contractors.size,
  };
}

export interface CategoryPoint {
  name: string;
  value: number;
  count: number;
}

export function topCategories(
  rows: DogovorRow[],
  key: 'object' | 'contractor',
  limit: number,
  onlyContracted = true,
): CategoryPoint[] {
  const map = new Map<string, CategoryPoint>();

  for (const row of rows) {
    if (onlyContracted && statusGroupOf(row.statusA) !== 'active') continue;

    const name = row[key] || 'Без названия';
    const point = map.get(name) ?? { name, value: 0, count: 0 };
    point.value += row.cost ?? 0;
    point.count++;
    map.set(name, point);
  }

  return [...map.values()].sort((a, b) => b.value - a.value).slice(0, limit);
}

export interface MonthlyPoint {
  key: string;
  label: string;
  amount: number;
  count: number;
}

function monthKey(value: string): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (!match) return null;

  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? `${match[1]}-${match[2]}` : null;
}

function monthRange(start: string, end: string): string[] {
  let [year, month] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const result: string[] = [];

  while ((year < endYear || (year === endYear && month <= endMonth)) && result.length < 180) {
    result.push(`${year}-${String(month).padStart(2, '0')}`);
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }

  return result;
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
