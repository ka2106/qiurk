import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryPoint } from '../../data/selectors';
import { formatMoney, truncate } from '../../lib/format';
import { EmptyState } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

export function TopObjectsChart({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) {
    return <EmptyState title="Нет данных по объектам" />;
  }

  const height = Math.max(240, data.length * 38);
  const description = data
    .slice(0, 3)
    .map((item) => `${item.name} — ${formatMoney(item.value)}`)
    .join('; ');

  return (
    <div
      style={{ height }}
      className="w-full"
      role="img"
      aria-label={`Топ объектов по сумме договоров. ${description}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }}>
          <CartesianGrid stroke="var(--c-line)" horizontal={false} />
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={168}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value: string) => truncate(value, 22)}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: 'var(--c-surface-2)' }}
            formatter={(value) => [formatMoney(Number(value)), 'Сумма договоров']}
          />
          <Bar dataKey="value" fill="var(--c-accent)" radius={[0, 6, 6, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
