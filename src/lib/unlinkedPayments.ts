import type { OplataRow } from '../types/qiurk';
import { formatMonth } from './format';

export type UnlinkedLinkKind = 'noId' | 'notFound';
export type UnlinkedSortKey = 'date' | 'amount' | 'purpose' | 'contractor' | 'object' | 'idA';
export type UnlinkedGroupMode =
  | 'none'
  | 'linkKind'
  | 'contract'
  | 'contractor'
  | 'object'
  | 'purpose'
  | 'year'
  | 'month';

export const UNLINKED_LINK_LABELS: Record<UnlinkedLinkKind, string> = {
  noId: 'Без idA',
  notFound: 'Договор не найден',
};

export const UNLINKED_LINK_DESCRIPTIONS: Record<UnlinkedLinkKind, string> = {
  noId: 'В оплате не заполнен идентификатор договора (idH пуст)',
  notFound: 'В оплате указан id, отсутствующий в реестре договоров',
};

export const UNLINKED_GROUP_OPTIONS: ReadonlyArray<{
  value: UnlinkedGroupMode;
  label: string;
}> = [
  { value: 'none', label: 'Без группировки' },
  { value: 'linkKind', label: 'По привязке' },
  { value: 'contract', label: 'По договору (ID)' },
  { value: 'contractor', label: 'По подрядчику' },
  { value: 'object', label: 'По объекту' },
  { value: 'purpose', label: 'По назначению' },
  { value: 'year', label: 'По году' },
  { value: 'month', label: 'По месяцу' },
];

export interface UnlinkedPaymentRow {
  key: string;
  date: string;
  amount: number | null;
  purpose: string;
  purposeKey: string;
  status: string;
  contractor: string;
  contractorKey: string;
  object: string;
  objectKey: string;
  idA: number | null;
  year: string;
  month: string;
  linkKind: UnlinkedLinkKind;
  search: string;
}

export interface UnlinkedPaymentFilters {
  objects: readonly string[];
  contractors: readonly string[];
  purposes: readonly string[];
  search: string;
  linkKind: UnlinkedLinkKind | '';
  year: string;
}

export interface UnlinkedLinkSummary {
  count: number;
  sum: number;
}

export interface UnlinkedPaymentGroup {
  key: string;
  label: string;
  detail: string;
  rows: UnlinkedPaymentRow[];
  count: number;
  sum: number;
  share: number;
}

export function normalizeDisplayText(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEntityKey(value: string | null | undefined): string {
  return normalizeDisplayText(value)
    .replace(/[\u00ab\u00bb\u2018\u2019\u201c\u201d"'`]/g, '')
    .replace(/[\u2013\u2014]/g, '-')
    .toLowerCase();
}

export function isUnlinkedPayment(row: OplataRow, registryIds: ReadonlySet<number>): boolean {
  return row.idA === null || row.idA === undefined || !registryIds.has(row.idA);
}

export function toUnlinkedPaymentRow(row: OplataRow, index: number): UnlinkedPaymentRow {
  const idA = typeof row.idA === 'number' && Number.isFinite(row.idA) ? row.idA : null;
  const linkKind: UnlinkedLinkKind = idA === null ? 'noId' : 'notFound';
  const date = normalizeDisplayText(row.date);
  const purpose = normalizeDisplayText(row.purpose);
  const status = normalizeDisplayText(row.status);
  const contractor = normalizeDisplayText(row.contractor);
  const object = normalizeDisplayText(row.object);
  const year = /^\d{4}/.test(date) ? date.slice(0, 4) : '';
  const month = /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : '';
  const search = [
    date,
    row.amount ?? '',
    purpose,
    status,
    contractor,
    object,
    idA ?? '',
    year,
    UNLINKED_LINK_LABELS[linkKind],
  ]
    .join(' ')
    .toLowerCase();

  return {
    key: `payment-${index}-${date}-${row.amount ?? 0}`,
    date,
    amount: typeof row.amount === 'number' && Number.isFinite(row.amount) ? row.amount : null,
    purpose,
    purposeKey: purpose.toLowerCase(),
    status,
    contractor,
    contractorKey: normalizeEntityKey(contractor),
    object,
    objectKey: normalizeEntityKey(object),
    idA,
    year,
    month,
    linkKind,
    search,
  };
}

export function buildCanonicalLabels(values: Iterable<string>): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const value of values) {
    const key = normalizeEntityKey(value);
    if (!key) continue;
    const label = normalizeDisplayText(value);
    let variants = counts.get(key);
    if (!variants) {
      variants = new Map();
      counts.set(key, variants);
    }
    variants.set(label, (variants.get(label) ?? 0) + 1);
  }

  const result = new Map<string, string>();
  for (const [key, variants] of counts) {
    let bestLabel = '';
    let bestCount = -1;
    for (const [label, count] of variants) {
      if (
        count > bestCount ||
        (count === bestCount && label.localeCompare(bestLabel, 'ru') < 0)
      ) {
        bestLabel = label;
        bestCount = count;
      }
    }
    result.set(key, bestLabel);
  }
  return result;
}

export function filterUnlinkedRows(
  rows: readonly UnlinkedPaymentRow[],
  filters: UnlinkedPaymentFilters,
): UnlinkedPaymentRow[] {
  const objectKeys = new Set(filters.objects.map(normalizeEntityKey).filter(Boolean));
  const contractorKeys = new Set(filters.contractors.map(normalizeEntityKey).filter(Boolean));
  const purposeValues = new Set(filters.purposes.map(normalizeDisplayText).filter(Boolean));
  const query = filters.search.trim().toLowerCase();

  return rows.filter((row) => {
    if (objectKeys.size > 0 && !objectKeys.has(row.objectKey)) return false;
    if (contractorKeys.size > 0 && !contractorKeys.has(row.contractorKey)) return false;
    if (purposeValues.size > 0 && !purposeValues.has(row.purpose)) return false;
    if (filters.linkKind && row.linkKind !== filters.linkKind) return false;
    if (filters.year && row.year !== filters.year) return false;
    if (query && !row.search.includes(query)) return false;
    return true;
  });
}

export function sortUnlinkedRows(
  rows: readonly UnlinkedPaymentRow[],
  sortState: { key: UnlinkedSortKey; desc: boolean },
): UnlinkedPaymentRow[] {
  const nextRows = [...rows];
  const { key, desc } = sortState;
  nextRows.sort((a, b) => {
    let diff: number;
    if (key === 'amount') {
      diff = (a.amount ?? 0) - (b.amount ?? 0);
    } else if (key === 'idA') {
      diff = (a.idA ?? 0) - (b.idA ?? 0);
    } else if (key === 'date') {
      diff = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    } else {
      const valueA = a[key] ?? '';
      const valueB = b[key] ?? '';
      diff = valueA.localeCompare(valueB, 'ru', { numeric: true });
    }
    return desc ? -diff : diff;
  });
  return nextRows;
}

export function summarizeUnlinkedLinks(
  rows: readonly UnlinkedPaymentRow[],
): Record<UnlinkedLinkKind, UnlinkedLinkSummary> {
  const result: Record<UnlinkedLinkKind, UnlinkedLinkSummary> = {
    noId: { count: 0, sum: 0 },
    notFound: { count: 0, sum: 0 },
  };
  for (const row of rows) {
    const entry = result[row.linkKind];
    entry.count++;
    entry.sum += row.amount ?? 0;
  }
  return result;
}

export function groupUnlinkedRows(
  rows: readonly UnlinkedPaymentRow[],
  mode: UnlinkedGroupMode,
  labels: {
    contractor: ReadonlyMap<string, string>;
    object: ReadonlyMap<string, string>;
  },
): UnlinkedPaymentGroup[] {
  if (mode === 'none' || rows.length === 0) return [];

  const buckets = new Map<string, { label: string; rows: UnlinkedPaymentRow[] }>();
  const add = (key: string, label: string, row: UnlinkedPaymentRow) => {
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { label, rows: [] };
      buckets.set(key, bucket);
    }
    bucket.rows.push(row);
  };

  for (const row of rows) {
    if (mode === 'linkKind') {
      add(row.linkKind, UNLINKED_LINK_LABELS[row.linkKind], row);
    } else if (mode === 'contract') {
      add(
        row.idA === null ? 'none' : String(row.idA),
        row.idA === null ? 'Без idA' : `ID ${row.idA}`,
        row,
      );
    } else if (mode === 'contractor') {
      const key = row.contractorKey || '__empty__';
      const label = row.contractorKey
        ? labels.contractor.get(row.contractorKey) ?? (row.contractor || 'Подрядчик не указан')
        : 'Подрядчик не указан';
      add(key, label, row);
    } else if (mode === 'object') {
      const key = row.objectKey || '__empty__';
      const label = row.objectKey
        ? labels.object.get(row.objectKey) ?? (row.object || 'Объект не указан')
        : 'Объект не указан';
      add(key, label, row);
    } else if (mode === 'purpose') {
      add(row.purposeKey || '__empty__', row.purpose || 'Без назначения', row);
    } else if (mode === 'year') {
      add(row.year || '__empty__', row.year || 'Без даты', row);
    } else if (mode === 'month') {
      add(row.month || '__empty__', row.month ? formatMonth(row.month) : 'Без даты', row);
    }
  }

  const total = rows.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const groups: UnlinkedPaymentGroup[] = [];

  for (const [key, bucket] of buckets) {
    const contractors = new Set(bucket.rows.map((row) => row.contractorKey).filter(Boolean));
    const objects = new Set(bucket.rows.map((row) => row.objectKey).filter(Boolean));
    let detail = '';

    if (mode === 'linkKind') {
      const kind = bucket.rows[0]?.linkKind;
      if (kind) detail = UNLINKED_LINK_DESCRIPTIONS[kind];
    } else if (mode === 'contract') {
      const contractorNames = [...contractors];
      const contractorLabel =
        contractorNames.length === 1
          ? labels.contractor.get(contractorNames[0]) ?? contractorNames[0]
          : contractorNames.length > 1
            ? `подрядчиков: ${contractorNames.length}`
            : '';
      detail = [
        contractorLabel,
        objects.size > 1 ? `объектов: ${objects.size}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    } else if (mode === 'contractor') {
      detail = objects.size > 0 ? `объектов: ${objects.size}` : '';
    } else if (mode === 'object') {
      detail = contractors.size > 0 ? `подрядчиков: ${contractors.size}` : '';
    } else if (mode === 'purpose') {
      detail = contractors.size > 0 ? `подрядчиков: ${contractors.size}` : '';
    } else {
      detail = contractors.size > 0 ? `подрядчиков: ${contractors.size} · объектов: ${objects.size}` : '';
    }

    const sum = bucket.rows.reduce((acc, row) => acc + (row.amount ?? 0), 0);
    groups.push({
      key,
      label: bucket.label,
      detail,
      rows: bucket.rows,
      count: bucket.rows.length,
      sum,
      share: total > 0 ? (sum / total) * 100 : 0,
    });
  }

  groups.sort(
    (a, b) =>
      b.sum - a.sum ||
      b.count - a.count ||
      a.label.localeCompare(b.label, 'ru', { numeric: true }),
  );
  return groups;
}
