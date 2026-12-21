import { extractLinks, stripLinks } from '../../lib/links';
import type { Ks2Row, UpdRow } from '../../types/qiurk';

export type ClosingKind = 'КС2' | 'УПД';
export type KindFilter = 'all' | 'ks2' | 'upd';
export type ClosingSortKey =
  | 'kind'
  | 'number'
  | 'date'
  | 'contract'
  | 'work'
  | 'object'
  | 'contractor'
  | 'amount'
  | 'status';

export interface ClosingDocRow {
  key: string;
  idA: number;
  contract: string;
  object: string;
  contractor: string;
  work: string;
  kind: ClosingKind;
  number: string;
  date: string;
  amount: number | null;
  status: string;
  link: string;
  search: string;
}

export const CLOSING_COLUMN_ORDER: ClosingSortKey[] = [
  'kind',
  'number',
  'date',
  'contract',
  'work',
  'object',
  'contractor',
  'amount',
  'status',
];
export const CLOSING_COLUMN_LABELS: Record<ClosingSortKey, string> = {
  kind: 'Тип',
  number: 'Номер',
  date: 'Дата',
  contract: 'Договор',
  work: 'Вид работ',
  object: 'Объект',
  contractor: 'Подрядчик',
  amount: 'Сумма',
  status: 'Статус',
};
export const CLOSING_COLUMN_WIDTHS: Record<ClosingSortKey, number> = {
  kind: 72,
  number: 110,
  date: 92,
  contract: 230,
  work: 180,
  object: 150,
  contractor: 190,
  amount: 140,
  status: 140,
};
export const CLOSINGS_DENSITY_KEY = 'qiurk.closings.table.density';
export const CLOSINGS_HIDDEN_COLUMNS_KEY = 'qiurk.closings.table.hiddenColumns';

export function parseKindFilter(value: string | null): KindFilter {
  if (value === 'ks2' || value === 'upd') return value;
  return 'all';
}

export function parseCost(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

const costFilterFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export function formatCostFilter(value: string): string {
  const parsed = parseCost(value);
  return parsed === null ? value : costFilterFormat.format(parsed);
}

export function docFromKs2(row: Ks2Row): ClosingDocRow {
  const contract = stripLinks(row.contract) || row.contract || `idA ${row.idA}`;
  return {
    key: `ks2-${row.idH}-${row.ksNum}-${row.dateKs}`,
    idA: row.idA,
    contract,
    object: row.object,
    contractor: row.contractor,
    work: row.work,
    kind: 'КС2',
    number: row.ksNum,
    date: row.dateKs,
    amount: row.sumKs,
    status: row.status,
    link: row.linkUrl || extractLinks(row.payment)[0] || '',
    search: `${contract} ${row.object} ${row.contractor} ${row.work} ${row.ksNum}`.toLowerCase(),
  };
}

export function docFromUpd(row: UpdRow): ClosingDocRow {
  const contract = stripLinks(row.contract) || row.contract || `idA ${row.idA}`;
  return {
    key: `upd-${row.idH}-${row.updNum}-${row.dateUpd}`,
    idA: row.idA,
    contract,
    object: row.object,
    contractor: row.contractor,
    work: row.work,
    kind: 'УПД',
    number: row.updNum,
    date: row.dateUpd,
    amount: row.sumUpd,
    status: '',
    link:
      row.linkUrl ||
      extractLinks(row.payment)[0] ||
      extractLinks(row.contract)[0] ||
      '',
    search: `${contract} ${row.object} ${row.contractor} ${row.work} ${row.updNum}`.toLowerCase(),
  };
}

