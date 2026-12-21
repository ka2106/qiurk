import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '../../lib/cn';
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import type { SnapshotTrendPoint } from '../../lib/snapshotTrend';
import { Card, CardHeader, CardTitle } from '../ui/Card';
import { DeltaTriangle } from '../ui/DeltaTriangle';
import { EmptyState, ErrorNotice, Skeleton } from '../ui/Feedback';
import { axisTick, tooltipStyle } from './chartTheme';

function TrendAmount({ value }: { value: number }) {
  return (
    <span className="tabular-nums" title={formatMoney(value)}>
      {formatMoneyCompact(value)}
    </span>
  );
}

function TrendDeltaAmount({
  value,
  previous,
}: {
  value: number;
  previous: number | null;
}) {
  if (previous === null) return <span className="text-muted">—</span>;
  const delta = value - previous;
  if (delta === 0) return <span className="tabular-nums text-muted">0 ₽</span>;
  const absolute = Math.abs(delta);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums',
        delta > 0 ? 'text-success' : 'text-danger',
      )}
      title={`Изменение к предыдущей дате: ${delta > 0 ? '+' : '−'}${formatMoney(absolute)}`}
    >
      <DeltaTriangle direction={delta > 0 ? 'up' : 'down'} />
      {delta > 0 ? '+' : '−'}
      {formatMoneyCompact(absolute)}
    </span>
  );
}

export function SnapshotTrendCard({
  points,
  loading,
  error,
  baseDate,
  compareDate,
  onRetry,
}: {
  points: readonly SnapshotTrendPoint[];
  loading: boolean;
  error: string | null;
  baseDate: string;
  compareDate: string;
  onRetry?: () => void;
}) {
  const latest = points[points.length - 1];

  return (
    <Card>
      <CardHeader className="border-b border-line/70">
        <CardTitle>Дебиторская задолженность</CardTitle>
      </CardHeader>

      {error ? (
        <div className="p-4 sm:p-5">
          <ErrorNotice
            title="Не удалось загрузить динамику по снимкам"
            description={error}
            action={
              onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  Повторить
                </button>
              ) : undefined
            }
          />
        </div>
      ) : loading ? (
        <div className="p-4 sm:p-5">
          <Skeleton className="h-[320px] w-full" />
        </div>
      ) : points.length === 0 ? (
        <EmptyState
          title="Нет сохранённых снимков"
          description="Динамика появится после первой выгрузки данных."
        />
      ) : (
        <>
          <div className="px-3 pb-2 pt-4 sm:px-5">
            <div
              className="h-[320px] w-full"
              role="img"
              aria-label={`Дебиторская задолженность по датам выгрузок: ${formatMoney(latest?.remainder ?? 0)}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[...points]} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--c-line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={16}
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
                    formatter={(value) => [formatMoney(Number(value)), 'Дебиторка']}
                  />
                  <Line
                    type="monotone"
                    dataKey="remainder"
                    name="Дебиторка"
                    stroke="var(--c-warning)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-line px-4 pb-4 sm:px-5">
            <div className="mt-3 max-h-[320px] overflow-auto rounded-xl border border-line">
              <table className="w-full min-w-[860px] table-fixed border-separate border-spacing-0 text-[12px]">
                <colgroup>
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '13%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th
                      rowSpan={2}
                      className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-left align-bottom text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
                    >
                      Дата выгрузки
                    </th>
                    <th
                      colSpan={2}
                      className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
                    >
                      Оплачено
                    </th>
                    <th
                      colSpan={2}
                      className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
                    >
                      Закрыто
                    </th>
                    <th
                      colSpan={2}
                      className="sticky top-0 z-10 border-b border-line bg-surface-2/95 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
                    >
                      Дебиторка
                    </th>
                  </tr>
                  <tr>
                    {['Сумма', 'Изменение', 'Сумма', 'Изменение', 'Сумма', 'Изменение'].map(
                      (label, index) => (
                        <th
                          key={`${label}-${index}`}
                          className="sticky top-[33px] z-10 border-b border-line bg-surface-2/95 px-3 py-1.5 text-right text-[9.5px] font-medium text-muted"
                        >
                          {label}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {points.map((point, index) => {
                    const previous = index > 0 ? points[index - 1] : null;
                    return (
                      <tr
                        key={point.date}
                        className={cn(
                          'hover:bg-surface-2/40',
                          point.date === compareDate && 'bg-accent-soft/35',
                        )}
                      >
                        <td className="border-b border-line/60 px-3 py-2 font-medium text-ink">
                          {point.label}
                          {point.date === baseDate ? (
                            <span className="ml-1.5 text-[10px] font-normal text-muted">база</span>
                          ) : point.date === compareDate ? (
                            <span className="ml-1.5 text-[10px] font-normal text-accent">свежая</span>
                          ) : null}
                        </td>
                        <td className="border-b border-line/60 px-3 py-2 text-right text-ink">
                          <TrendAmount value={point.paid} />
                        </td>
                        <td className="border-b border-line/60 px-3 py-2 text-right">
                          <TrendDeltaAmount
                            value={point.paid}
                            previous={previous ? previous.paid : null}
                          />
                        </td>
                        <td className="border-b border-line/60 px-3 py-2 text-right text-ink">
                          <TrendAmount value={point.closed} />
                        </td>
                        <td className="border-b border-line/60 px-3 py-2 text-right">
                          <TrendDeltaAmount
                            value={point.closed}
                            previous={previous ? previous.closed : null}
                          />
                        </td>
                        <td
                          className={cn(
                            'border-b border-line/60 px-3 py-2 text-right',
                            point.remainder < 0 ? 'font-medium text-danger' : 'text-ink',
                          )}
                        >
                          <TrendAmount value={point.remainder} />
                        </td>
                        <td className="border-b border-line/60 px-3 py-2 text-right">
                          <TrendDeltaAmount
                            value={point.remainder}
                            previous={previous ? previous.remainder : null}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
