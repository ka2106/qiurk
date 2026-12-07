import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Ks2StatusSummary } from '../../data/selectors';
import { formatMoney, formatMoneyCompact, formatNumber } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { EmptyState } from '../ui/Feedback';
import { CHART_COLORS, tooltipStyle } from './chartTheme';

export function Ks2Donut({ summary }: { summary: Ks2StatusSummary }) {
  if (summary.entries.length === 0) {
    return <EmptyState title="Нет актов КС2" description="Связанные акты не найдены." />;
  }

  const hasSums = summary.totalSum > 0;
  const data = summary.entries.map((entry) => ({
    name: statusLabel(entry.status),
    value: hasSums ? entry.sum : entry.count,
    count: entry.count,
    sum: entry.sum,
  }));

  return (
    <div>
      <div
        className="relative h-[220px]"
        role="img"
        aria-label={`КС2 по статусам: ${summary.entries
          .map((entry) => `${statusLabel(entry.status)} — ${entry.count} на ${formatMoney(entry.sum)}`)
          .join('; ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={64}
              outerRadius={94}
              paddingAngle={2}
              stroke="var(--c-surface)"
              strokeWidth={2}
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: 'var(--c-muted)', fontSize: 11 }}
              formatter={(value, name) => [
                hasSums ? formatMoney(Number(value)) : formatNumber(Number(value)),
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
            Сумма КС2
          </span>
          <span className="mt-0.5 text-lg font-semibold tabular-nums text-ink">
            {formatMoneyCompact(summary.totalSum)}
          </span>
          <span className="text-[11px] text-muted">{formatNumber(summary.totalCount)} актов</span>
        </div>
      </div>

      <ul className="mt-2 max-h-[190px] space-y-1.5 overflow-y-auto pr-1">
        {summary.entries.map((entry, index) => (
          <li key={entry.status} className="flex items-center gap-2 text-[12px]">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
            />
            <span className="min-w-0 flex-1 truncate text-ink-soft" title={statusLabel(entry.status)}>
              {statusLabel(entry.status)}
            </span>
            <span className="shrink-0 tabular-nums text-muted">{formatNumber(entry.count)}</span>
            <span className="w-20 shrink-0 text-right tabular-nums text-muted">
              {formatMoneyCompact(entry.sum)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
