import { statusTone, type Tone } from './status';

export interface ExportLink {
  text: string;
  url?: string;
}

export type ExportCellValue = string | number | boolean | null | undefined | ExportLink;

export type ExportColumnFormat = 'text' | 'money' | 'integer' | 'percent' | 'date' | 'status';

export interface ExportColumn {
  header: string;
  format?: ExportColumnFormat;
  /** Переопределяет автоматический расчёт итога для числовой колонки. */
  total?: boolean;
  /** Закрепить колонку при прокрутке (используется для ведущих колонок). */
  frozen?: boolean;
  /** Относительный вес колонки при расчёте ширины в PDF. */
  width?: number;
  /** Предлагать колонку отмеченной при открытии окна экспорта (по видимости в таблице). */
  defaultSelected?: boolean;
  /** Не переносить текст в ячейках колонки в PDF. */
  noWrap?: boolean;
}

export type ExportScope = 'filtered' | 'all';
export type ExportFormat = 'xlsx' | 'pdf';

export interface ExportRequestOptions {
  includeLinks: boolean;
  scope: ExportScope;
  format: ExportFormat;
}

export interface ExportMetric {
  label: string;
  value: string;
}

export interface ExportStat {
  label: string;
  value: string;
  hint?: string;
  group?: string;
}

export interface ExportMeta {
  title?: string;
  subtitle?: string;
  /** Дата актуальности исходных данных (ISO). */
  sourceDate?: string;
  /** Применённые фильтры в человекочитаемом виде. */
  filters?: readonly string[];
  note?: string;
  metrics?: readonly ExportMetric[];
  /** Счётчики для Excel-блока статистики: «Договоров, шт.», «Подрядчиков, шт.» и т.п. */
  stats?: readonly ExportStat[];
  /** Краткий контекст выборки для Excel: максимум города/подрядчики. */
  context?: readonly string[];
}

export interface ExportSheet {
  name: string;
  columns: readonly ExportColumn[];
  rows: readonly (readonly ExportCellValue[])[];
  description?: string;
  totals?: boolean;
  /** Подпись для счётчика строк на листе: «Договоров» → «Договоров, шт.». */
  countLabel?: string;
  /** Готовый набор показателей/плиток для табличного листа. */
  stats?: readonly ExportStat[];
  /** Лист-дашборд с плитками (без таблицы). */
  tiles?: readonly ExportStat[];
  /** Раздел выбран по умолчанию в окне экспорта. */
  defaultSelected?: boolean;
}

export type ExportOrientation = 'auto' | 'portrait' | 'landscape';

export interface ExportCommonOptions {
  fileName: string;
  sheets: readonly ExportSheet[];
  includeLinks?: boolean;
  meta?: ExportMeta;
  orientation?: ExportOrientation;
  includeSummary?: boolean;
  includeTotals?: boolean;
  includeStats?: boolean;
  watermark?: boolean;
}

export type ExportWorkbookOptions = ExportCommonOptions;
export type ExportPdfOptions = ExportCommonOptions;

export function isNumericFormat(format: ExportColumnFormat | undefined): boolean {
  return format === 'money' || format === 'integer' || format === 'percent';
}

export function columnHasTotal(column: ExportColumn): boolean {
  if (column.total !== undefined) return column.total;
  return column.format === 'money' || column.format === 'integer';
}

export function sheetHasTotals(sheet: ExportSheet): boolean {
  if (sheet.totals === false) return false;
  if (sheet.rows.length === 0) return false;
  return sheet.columns.some(columnHasTotal);
}

export function computeColumnTotals(sheet: ExportSheet): Array<number | null> {
  return sheet.columns.map((column, index) => {
    if (!columnHasTotal(column)) return null;
    let sum = 0;
    let hasValue = false;
    for (const row of sheet.rows) {
      const value = row[index];
      if (typeof value === 'number' && Number.isFinite(value)) {
        sum += value;
        hasValue = true;
      }
    }
    return hasValue ? sum : 0;
  });
}

export function resolveExportOrientation(
  options: Pick<ExportCommonOptions, 'orientation' | 'sheets'>,
): 'portrait' | 'landscape' {
  if (options.orientation === 'portrait' || options.orientation === 'landscape') {
    return options.orientation;
  }
  const maxColumns = options.sheets.reduce(
    (max, sheet) => Math.max(max, sheet.columns.length || ((sheet.tiles?.length ?? 0) > 0 ? 5 : 0)),
    0,
  );
  return maxColumns > 4 ? 'landscape' : 'portrait';
}

export function exportBaseName(fileName: string): string {
  return fileName.replace(/\.(xlsx|pdf)$/i, '');
}

export function exportTitle(options: Pick<ExportCommonOptions, 'fileName' | 'meta'>): string {
  return options.meta?.title?.trim() || exportBaseName(options.fileName).replace(/_/g, ' ').trim() || 'Экспорт';
}

export function parseExportDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatExportDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : parseExportDate(value);
  if (!date) return String(value);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function formatExportDateTime(value: string | Date): string {
  const date = value instanceof Date ? value : parseExportDate(value);
  if (!date) return String(value);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${formatExportDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const moneyFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const moneyWholeFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const integerFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export function formatExportMoney(value: number, whole = false): string {
  const formatter = whole ? moneyWholeFormatter : moneyFormatter;
  return `${formatter.format(value)}\u00A0₽`;
}

export function formatExportInteger(value: number): string {
  return integerFormatter.format(value);
}

export function formatExportPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}

export function exportPlainText(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return value.text;
  if (typeof value === 'number') return String(Math.round(value));
  return String(value);
}

export function formatExportText(
  value: ExportCellValue,
  format: ExportColumnFormat | undefined,
): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return value.text;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    if (format === 'money') return formatExportMoney(value);
    if (format === 'integer') return formatExportInteger(value);
    if (format === 'percent') return formatExportPercent(value);
    return String(value);
  }
  if (format === 'date' && typeof value === 'string') {
    const formatted = formatExportDate(value);
    return formatted;
  }
  return String(value);
}

export interface StatusToneColors {
  font: string;
  fill: string;
}

// Экспортная палитра согласована с UI-токенами (контрастные оттенки для таблиц и печати).
export const STATUS_TONE_COLORS: Record<Tone, StatusToneColors> = {
  neutral: { font: 'FF475467', fill: 'FFF2F4F7' },
  accent: { font: 'FF4338CA', fill: 'FFEEF0FF' },
  success: { font: 'FF047857', fill: 'FFE7F8F1' },
  warning: { font: 'FF92400E', fill: 'FFFDF5E6' },
  danger: { font: 'FFB42318', fill: 'FFFDEEEE' },
  info: { font: 'FF0E7490', fill: 'FFE6F6FA' },
};

export const STATUS_TONE_HEX: Record<Tone, string> = {
  neutral: '#475467',
  accent: '#4338CA',
  success: '#047857',
  warning: '#92400E',
  danger: '#B42318',
  info: '#0E7490',
};

export function statusColors(value: string): StatusToneColors {
  return STATUS_TONE_COLORS[statusTone(value)];
}

export function statusTextColor(value: string): string {
  return STATUS_TONE_HEX[statusTone(value)];
}

export function formatExportContext(
  label: string,
  values: readonly string[],
  maxListed = 5,
): string | null {
  const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true }),
  );
  if (unique.length === 0) return null;
  if (unique.length <= maxListed) return `${label}: ${unique.join(', ')}`;
  return `${label}: ${formatExportInteger(unique.length)}`;
}

export function collectExportContext(
  rows: readonly { object?: string | null; contractor?: string | null }[],
): string[] {
  const objects: string[] = [];
  const contractors: string[] = [];
  for (const row of rows) {
    if (row.object) objects.push(row.object);
    if (row.contractor) contractors.push(row.contractor);
  }
  return [
    formatExportContext('Объекты', objects),
    formatExportContext('Подрядчики', contractors),
  ].filter((value): value is string => Boolean(value));
}
