const integerFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const compactFormat = new Intl.NumberFormat('ru-RU', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const decimalFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

const MONTHS = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatNumber(value: number | null | undefined): string {
  return isFiniteNumber(value) ? integerFormat.format(value) : '—';
}

export function formatMoney(value: number | null | undefined): string {
  return isFiniteNumber(value) ? `${integerFormat.format(value)} ₽` : '—';
}

export function formatMoneyCompact(value: number | null | undefined): string {
  return isFiniteNumber(value) ? `${compactFormat.format(value)} ₽` : '—';
}

export function formatPercent(value: number | null | undefined): string {
  return isFiniteNumber(value) ? `${decimalFormat.format(value)}%` : '—';
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('ru-RU');
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}

export function formatMonth(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const index = Number(month) - 1;

  return index >= 0 && index < MONTHS.length ? `${MONTHS[index]} ${year}` : monthKey;
}

export function truncate(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

export function plural(value: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(value) % 10;
  const mod100 = Math.abs(value) % 100;

  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;

  return many;
}
