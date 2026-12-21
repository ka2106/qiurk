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
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import type { PeriodSlice } from '../../lib/snapshotSlices';
import { EmptyState } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

export function PeriodSlicesChart({ data }: { data: PeriodSlice[] }) {
  if (data.length === 0) {
    return <EmptyState title="Нет данных по периодам" description="Для выбранной гранулярности данных нет." />;
  }

  const payments = data.reduce((sum, point) => sum + point.paymentsSum, 0);
  const ks2 = data.reduce((sum, point) => sum + point.ks2Sum, 0);
  const upd = data.reduce((sum, point) => sum + point.updSum, 0);

  return (
    <div>
      <div
        className="h-[280px] w-full"
        role="img"
        aria-label={`Срезы по периодам: оплаты ${formatMoney(payments)}, КС2 ${formatMoney(ks2)}, УПД ${formatMoney(upd)}`}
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
              width={86}
              tickFormatter={(value: number) => formatMoneyCompact(value)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: 'var(--c-muted)', fontSize: 11 }}
              cursor={{ fill: 'var(--c-surface-2)' }}
              formatter={(value, name) => [formatMoney(Number(value)), String(name)]}
            />
            <Bar
              dataKey="paymentsSum"
              name="Оплаты"
              fill="var(--c-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={20}
            />
            <Line
              type="monotone"
              dataKey="ks2Sum"
              name="КС2"
              stroke="var(--c-success)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="updSum"
              name="УПД"
              stroke="var(--c-warning)"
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
            {formatMoneyCompact(payments)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-success" />
            КС2
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(ks2)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            <span aria-hidden className="size-2 rounded-full bg-warning" />
            УПД
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(upd)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
