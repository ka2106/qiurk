import type { OplataRow } from '../types/qiurk';
import type { ExportStat } from './exportShared';
import { formatMoney, formatNumber, formatPercent } from './format';
import { statusLabel } from './status';

export interface SectionStat {
  label: string;
  value: string;
  hint?: string;
}

export function isAdvancePurpose(purpose: string): boolean {
  return (purpose || '').trim().toLowerCase().startsWith('аванс');
}

export function buildPaymentSummaryStats(
  rows: OplataRow[],
  totalSum: number,
  contractCost: number,
): SectionStat[] {
  const advanceRows = rows.filter((row) => isAdvancePurpose(row.purpose));
  const advanceSum = advanceRows.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const advanceCount = advanceRows.length;
  const otherSum = totalSum - advanceSum;
  const otherCount = rows.length - advanceCount;
  const advanceShare = contractCost > 0 ? (advanceSum / contractCost) * 100 : 0;

  return [
    {
      label: 'Платежи',
      value: formatMoney(totalSum),
      hint: `${formatNumber(rows.length)} шт.`,
    },
    {
      label: 'Авансы',
      value: formatMoney(advanceSum),
      hint: `${formatNumber(advanceCount)} шт.`,
    },
    {
      label: 'Прочие',
      value: formatMoney(otherSum),
      hint: `${formatNumber(otherCount)} шт.`,
    },
    {
      label: '% авансов',
      value: formatPercent(advanceShare),
    },
  ];
}

export interface ClosingStatRow {
  status?: string | null;
  amount?: number | null;
}

export function buildClosingTiles(
  rows: readonly ClosingStatRow[],
  baseLabel: string,
): ExportStat[] {
  const total = rows.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const byStatus = new Map<string, { count: number; sum: number }>();
  for (const row of rows) {
    const label = statusLabel(row.status ?? '') || 'Без статуса';
    const group = byStatus.get(label) ?? { count: 0, sum: 0 };
    group.count++;
    group.sum += row.amount ?? 0;
    byStatus.set(label, group);
  }

  const paid = byStatus.get('Оплачено') ?? { count: 0, sum: 0 };
  byStatus.delete('Оплачено');

  const tiles: ExportStat[] = [
    { label: `${baseLabel}, шт.`, value: formatNumber(rows.length) },
    { label: `Сумма ${baseLabel}`, value: formatMoney(total) },
    { label: 'Оплачено, шт.', value: formatNumber(paid.count) },
    { label: 'Оплачено, сумма', value: formatMoney(paid.sum) },
  ];
  [...byStatus.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], 'ru'))
    .forEach(([label, group]) => {
      tiles.push({
        label: `${label}, шт.`,
        value: formatNumber(group.count),
        hint:
          label !== 'Ожидаем КС' && group.sum > 0 ? formatMoney(group.sum) : undefined,
      });
    });
  return tiles;
}
