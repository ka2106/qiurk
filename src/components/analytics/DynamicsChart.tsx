import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney, formatMoneyCompact, formatPercent } from '../../lib/format';
import { EmptyState } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

export interface DynamicsPoint {
  key: string;
  label: string;
  payments: number;
  closed: number;
}

export function DynamicsChart({ data }: { data: DynamicsPoint[] }) {
  if (data.length === 0) {
    return <EmptyState title="Нет данных для динамики" />;
  }

  const totalPayments = data.reduce((sum, point) => sum + point.payments, 0);
  const totalClosed = data.reduce((sum, point) => sum + point.closed, 0);
  const coverage = totalPayments > 0 ? (totalClosed / totalPayments) * 100 : 0;

  return (
    <div>
      <div
        className="h-[320px] w-full"
        role="img"
        aria-label={`Динамика оплат и закрытий по месяцам: оплаты ${formatMoney(totalPayments)}, закрыто ${formatMoney(totalClosed)}`}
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
            <Bar
              dataKey="payments"
              name="Оплаты"
              fill="var(--c-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={18}
            />
            <Line
              type="monotone"
              dataKey="closed"
              name="Закрыто (КС2 + УПД)"
              stroke="var(--c-success)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-accent" />
            Оплаты
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(totalPayments)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-success" />
            Закрыто
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(totalClosed)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Покрытие закрытием</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatPercent(coverage)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
