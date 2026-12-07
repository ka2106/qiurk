import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyPoint } from '../../data/selectors';
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import { EmptyState } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

export function PaymentsChart({ data }: { data: MonthlyPoint[] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        title="Нет данных об оплатах"
        description="Среди законтрактованных договоров нет платежей с корректными датами."
      />
    );
  }

  const total = data.reduce((sum, point) => sum + point.amount, 0);
  const average = total / data.length;
  const peak = data.reduce(
    (best, point) => (point.amount > best.amount ? point : best),
    data[0],
  );

  return (
    <div>
      <div
        className="h-[340px] w-full"
        role="img"
        aria-label={`Оплаты по месяцам: всего ${formatMoney(total)}, пик ${peak.label} — ${formatMoney(peak.amount)}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="paymentsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--c-accent)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--c-accent)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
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
              formatter={(value) => [formatMoney(Number(value)), 'Оплаты']}
            />
            <Area
              type="monotone"
              dataKey="amount"
              name="Оплаты"
              stroke="var(--c-accent)"
              strokeWidth={2}
              fill="url(#paymentsFill)"
              dot={false}
              activeDot={{ r: 4 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
        <div>
          <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Всего оплат</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(total)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">В среднем за месяц</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(average)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">Пик: {peak.label}</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
            {formatMoneyCompact(peak.amount)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
