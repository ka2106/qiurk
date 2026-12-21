import type { SnapshotDataset } from '../data/source';
import { formatMonth } from './format';

export type SliceGranularity = 'day' | 'week' | 'month';

export interface PeriodSlice {
  key: string;
  label: string;
  contractsCount: number;
  contractsSum: number;
  ks2Count: number;
  ks2Sum: number;
  updCount: number;
  updSum: number;
  paymentsCount: number;
  paymentsSum: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parseDateParts(value: string | null | undefined): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function isoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function isoWeekNumber(date: Date): number {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNumber = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function periodOf(
  value: string | null | undefined,
  granularity: SliceGranularity,
): { key: string; label: string } | null {
  const parts = parseDateParts(value);
  if (!parts) return null;
  if (granularity === 'day') {
    const key = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
    return { key, label: `${pad(parts.day)}.${pad(parts.month)}.${parts.year}` };
  }
  if (granularity === 'month') {
    const key = `${parts.year}-${pad(parts.month)}`;
    return { key, label: formatMonth(key) };
  }
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = (date.getUTCDay() + 6) % 7;
  const monday = new Date(date);
  monday.setUTCDate(monday.getUTCDate() - weekday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const key = isoDate(monday);
  return {
    key,
    label: `${isoWeekNumber(monday)} нед · ${pad(monday.getUTCDate())}.${pad(
      monday.getUTCMonth() + 1,
    )}–${pad(sunday.getUTCDate())}.${pad(sunday.getUTCMonth() + 1)}.${sunday.getUTCFullYear()}`,
  };
}

interface SliceBucket {
  slice: PeriodSlice;
  contractIds: Set<number>;
}

function emptySlice(key: string, label: string): PeriodSlice {
  return {
    key,
    label,
    contractsCount: 0,
    contractsSum: 0,
    ks2Count: 0,
    ks2Sum: 0,
    updCount: 0,
    updSum: 0,
    paymentsCount: 0,
    paymentsSum: 0,
  };
}

export interface ComparePeriodPoint {
  key: string;
  label: string;
  basePayments: number;
  comparePayments: number;
  baseClosed: number;
  compareClosed: number;
}

export function buildComparePeriodSlices(
  base: readonly PeriodSlice[],
  compare: readonly PeriodSlice[],
): ComparePeriodPoint[] {
  const map = new Map<string, ComparePeriodPoint>();
  const ensure = (key: string, label: string): ComparePeriodPoint => {
    const existing = map.get(key);
    if (existing) return existing;
    const entry: ComparePeriodPoint = {
      key,
      label,
      basePayments: 0,
      comparePayments: 0,
      baseClosed: 0,
      compareClosed: 0,
    };
    map.set(key, entry);
    return entry;
  };
  for (const slice of base) {
    const entry = ensure(slice.key, slice.label);
    entry.basePayments = slice.paymentsSum;
    entry.baseClosed = slice.ks2Sum + slice.updSum;
  }
  for (const slice of compare) {
    const entry = ensure(slice.key, slice.label);
    entry.comparePayments = slice.paymentsSum;
    entry.compareClosed = slice.ks2Sum + slice.updSum;
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function buildPeriodSlices(
  dataset: SnapshotDataset,
  granularity: SliceGranularity,
): PeriodSlice[] {
  const buckets = new Map<string, SliceBucket>();
  const bucketFor = (period: { key: string; label: string } | null): SliceBucket | null => {
    if (!period) return null;
    let bucket = buckets.get(period.key);
    if (!bucket) {
      bucket = { slice: emptySlice(period.key, period.label), contractIds: new Set() };
      buckets.set(period.key, bucket);
    }
    return bucket;
  };

  for (const row of dataset.contracts) {
    if (row.cost === null || row.cost === undefined) continue;
    const bucket = bucketFor(periodOf(row.date, granularity));
    if (!bucket) continue;
    bucket.contractIds.add(row.idA);
    bucket.slice.contractsSum += row.cost;
  }
  for (const row of dataset.related.ks2) {
    const bucket = bucketFor(periodOf(row.dateKs, granularity));
    if (!bucket) continue;
    bucket.slice.ks2Count++;
    bucket.slice.ks2Sum += row.sumKs ?? 0;
  }
  for (const row of dataset.related.upd) {
    const bucket = bucketFor(periodOf(row.dateUpd, granularity));
    if (!bucket) continue;
    bucket.slice.updCount++;
    bucket.slice.updSum += row.sumUpd ?? 0;
  }
  for (const row of dataset.related.oplaty) {
    const bucket = bucketFor(periodOf(row.date, granularity));
    if (!bucket) continue;
    bucket.slice.paymentsCount++;
    bucket.slice.paymentsSum += row.amount ?? 0;
  }

  return [...buckets.values()]
    .map((bucket) => ({
      ...bucket.slice,
      contractsCount: bucket.contractIds.size,
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}
