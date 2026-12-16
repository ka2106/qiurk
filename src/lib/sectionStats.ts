import type { OplataRow } from '../types/qiurk';
import { formatMoneyCompact, formatNumber } from './format';

export interface SectionStat {
  label: string;
  value: string;
  hint?: string;
}

export function buildPaymentPurposeStats(
  rows: OplataRow[],
  totalSum: number,
): SectionStat[] {
  const map = new Map<string, { count: number; sum: number }>();
  for (const row of rows) {
    const name = (row.purpose || '').trim() || 'Без назначения';
    const entry = map.get(name) ?? { count: 0, sum: 0 };
    entry.count++;
    entry.sum += row.amount ?? 0;
    map.set(name, entry);
  }

  const entries = [...map.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.sum - a.sum);
  const top = entries.length <= 3 ? entries : entries.slice(0, 2);
  const rest = entries.length <= 3 ? [] : entries.slice(2);
  const restCount = rest.reduce((sum, item) => sum + item.count, 0);
  const restSum = rest.reduce((sum, item) => sum + item.sum, 0);

  return [
    {
      label: 'Платежей',
      value: `${formatNumber(rows.length)} шт.`,
      hint: formatMoneyCompact(totalSum),
    },
    ...top.map((item) => ({
      label: item.name,
      value: `${formatNumber(item.count)} шт.`,
      hint: formatMoneyCompact(item.sum),
    })),
    ...(rest.length > 0
      ? [
          {
            label: 'Прочие',
            value: `${formatNumber(restCount)} шт.`,
            hint: formatMoneyCompact(restSum),
          },
        ]
      : []),
  ];
}
