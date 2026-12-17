import type { OplataRow } from '../types/qiurk';
import { formatMoney, formatNumber, formatPercent } from './format';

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
