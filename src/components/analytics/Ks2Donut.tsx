import { useState } from 'react';
import type { Ks2StatusSummary } from '../../data/selectors';
import { cn } from '../../lib/cn';
import { formatMoneyCompact, formatNumber, formatPercent } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { EmptyState } from '../ui/Feedback';
import { Meter } from '../ui/Meter';

type Ks2Metric = 'sum' | 'count';

export function Ks2Donut({
  summary,
  onSelectStatus,
}: {
  summary: Ks2StatusSummary;
  onSelectStatus?: (status: string) => void;
}) {
  const [metric, setMetric] = useState<Ks2Metric>(summary.totalSum > 0 ? 'sum' : 'count');

  if (summary.entries.length === 0) {
    return <EmptyState title="Нет актов КС2" description="Связанные акты не найдены." />;
  }

  const entries = [...summary.entries]
    .map((entry) => ({
      status: statusLabel(entry.status),
      count: entry.count,
      sum: entry.sum,
    }))
    .sort((a, b) =>
      metric === 'sum'
        ? b.sum - a.sum || b.count - a.count
        : b.count - a.count || b.sum - a.sum,
    );
  const totalValue = metric === 'sum' ? summary.totalSum : summary.totalCount;
  const valueOf = (entry: { count: number; sum: number }) =>
    metric === 'sum' ? entry.sum : entry.count;
  const max = Math.max(...entries.map(valueOf), 1);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-muted tabular-nums">
          {formatNumber(summary.totalCount)} актов · {formatMoneyCompact(summary.totalSum)}
        </span>
        <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
          {(
            [
              { value: 'sum' as const, label: 'По сумме' },
              { value: 'count' as const, label: 'По количеству' },
            ]
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={metric === option.value}
              onClick={() => setMetric(option.value)}
              className={cn(
                'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                metric === option.value
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:bg-surface-2 hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
        {entries.map((entry) => {
          const value = valueOf(entry);
          const share = totalValue > 0 ? (value / totalValue) * 100 : 0;
          const content = (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className="min-w-0 truncate text-[12px] font-medium text-ink transition-colors group-hover:text-accent"
                  title={entry.status}
                >
                  {entry.status}
                </span>
                <span className="shrink-0 text-[12px] font-semibold tabular-nums text-ink">
                  {metric === 'sum'
                    ? formatMoneyCompact(entry.sum)
                    : `${formatNumber(entry.count)} шт.`}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Meter
                  value={(Math.max(value, 0) / max) * 100}
                  className="flex-1"
                  barClassName="bg-accent"
                />
                <span className="w-24 shrink-0 text-right text-[10px] tabular-nums text-muted">
                  {metric === 'sum'
                    ? `${formatNumber(entry.count)} шт. · ${formatPercent(share)}`
                    : `${formatMoneyCompact(entry.sum)} · ${formatPercent(share)}`}
                </span>
              </div>
            </>
          );

          return (
            <li key={entry.status}>
              {onSelectStatus ? (
                <button
                  type="button"
                  onClick={() => onSelectStatus(entry.status)}
                  title={`Открыть в «Закрытиях»: ${entry.status}`}
                  className="group -mx-2 block w-[calc(100%+16px)] rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                >
                  {content}
                </button>
              ) : (
                <div className="px-0 py-1.5">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
