import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate, formatMoney, formatMoneyCompact } from '../../lib/format';
import type { ComparePeriodPoint } from '../../lib/snapshotSlices';
import { EmptyState } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

export function ComparePeriodsChart({
  data,
  baseDate,
  compareDate,
}: {
  data: ComparePeriodPoint[];
  baseDate: string;
  compareDate: string;
}) {
  if (data.length === 0) {
    return (
      <EmptyState
        title="Нет данных по периодам"
        description="Для выбранной гранулярности данных нет."
      />
    );
  }

  const baseLabel = formatDate(baseDate);
  const compareLabel = formatDate(compareDate);
  const basePayments = data.reduce((sum, point) => sum + point.basePayments, 0);
  const comparePayments = data.reduce((sum, point) => sum + point.comparePayments, 0);
  const baseClosed = data.reduce((sum, point) => sum + point.baseClosed, 0);
  const compareClosed = data.reduce((sum, point) => sum + point.compareClosed, 0);

  return (
    <div>
      <div
        className="h-[320px] w-full"
        role="img"
        aria-label={`Сравнение оплат и закрытий: ${baseLabel} — оплаты ${formatMoney(basePayments)}, закрыто ${formatMoney(baseClosed)}; ${compareLabel} — оплаты ${formatMoney(comparePayments)}, закрыто ${formatMoney(compareClosed)}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--c-line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              minTickGap={24}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={88}
              tickFormatter={(value: number) => formatMoneyCompact(value)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: 'var(--c-muted)', fontSize: 11 }}
              cursor={{ fill: 'var(--c-surface-2)' }}
              formatter={(value, name) => [formatMoney(Number(value)), String(name)]}
            />
            <Legend wrapperStyle={{ fontSize: 11, color: 'var(--c-muted)' }} />
            <Bar
              dataKey="basePayments"
              name={`Оплаты · ${baseLabel}`}
              fill="var(--c-muted)"
              fillOpacity={0.45}
              radius={[4, 4, 0, 0]}
              maxBarSize={12}
            />
            <Bar
              dataKey="comparePayments"
              name={`Оплаты · ${compareLabel}`}
              fill="var(--c-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={12}
            />
            <Line
              type="monotone"
              dataKey="baseClosed"
              name={`Закрыто · ${baseLabel}`}
              stroke="var(--c-warning)"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="compareClosed"
              name={`Закрыто · ${compareLabel}`}
              stroke="var(--c-success)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-muted/50" />
            Оплаты · {baseLabel}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(basePayments)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-accent" />
            Оплаты · {compareLabel}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(comparePayments)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-warning" />
            Закрыто · {baseLabel}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(baseClosed)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-success" />
            Закрыто · {compareLabel}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(compareClosed)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
