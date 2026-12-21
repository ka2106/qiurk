import { cn } from '../../lib/cn';
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatSnapshotDate,
  plural,
} from '../../lib/format';
import type {
  CompareEntityMetric,
  EntityChangeRow,
  TopEntitySortMode,
} from '../../lib/snapshotTopEntities';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { EmptyState } from '../ui/Feedback';
import { SegmentedControl } from '../ui/SegmentedControl';

const METRIC_OPTIONS: ReadonlyArray<{ value: CompareEntityMetric; label: string }> = [
  { value: 'cost', label: 'Сумма' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'closed', label: 'Закрыто' },
  { value: 'remainder', label: 'Дебиторка' },
];

const MODE_OPTIONS: ReadonlyArray<{ value: TopEntitySortMode; label: string }> = [
  { value: 'top', label: 'Топ' },
  { value: 'growth', label: 'Рост' },
  { value: 'drop', label: 'Падение' },
];

function signedMoneyCompact(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatMoneyCompact(Math.abs(value))}`;
}

function deltaTone(value: number): string {
  if (value > 0) return 'text-success';
  if (value < 0) return 'text-danger';
  return 'text-muted';
}

export function CompareTopEntitiesTable({
  title,
  kind,
  rows,
  metric,
  onMetricChange,
  mode,
  onModeChange,
  comparisonEnabled,
  baseDate,
  compareDate,
  latestDate,
  onOpen,
}: {
  title: string;
  kind: 'object' | 'contractor';
  rows: readonly EntityChangeRow[];
  metric: CompareEntityMetric;
  onMetricChange: (metric: CompareEntityMetric) => void;
  mode: TopEntitySortMode;
  onModeChange: (mode: TopEntitySortMode) => void;
  comparisonEnabled: boolean;
  baseDate: string;
  compareDate: string;
  latestDate: string;
  onOpen?: (name: string) => void;
}) {
  const emptyTitle =
    mode === 'growth'
      ? kind === 'object'
        ? 'Нет роста по объектам'
        : 'Нет роста по подрядчикам'
      : mode === 'drop'
        ? kind === 'object'
          ? 'Нет снижения по объектам'
          : 'Нет снижения по подрядчикам'
        : kind === 'object'
          ? 'Нет данных по объектам'
          : 'Нет данных по подрядчикам';

  return (
    <Card className="min-w-0">
      <CardHeader className="flex-col items-start gap-3 border-b border-line/70 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            {comparisonEnabled
              ? `${formatSnapshotDate(baseDate, latestDate)} → ${formatSnapshotDate(compareDate, latestDate)} · ${
                  mode === 'growth'
                    ? 'лидеры роста'
                    : mode === 'drop'
                      ? 'максимальное снижение'
                      : 'по значению на свежую дату'
                }`
              : formatSnapshotDate(compareDate, latestDate)}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={metric}
            options={METRIC_OPTIONS}
            onChange={onMetricChange}
            ariaLabel={`Показатель для «${title}»`}
          />
          {comparisonEnabled ? (
            <SegmentedControl
              value={mode}
              options={MODE_OPTIONS}
              onChange={onModeChange}
              ariaLabel={`Сортировка для «${title}»`}
            />
          ) : null}
        </div>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState title={emptyTitle} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] border-separate border-spacing-0 text-[12px]">
            <thead>
              <tr>
                <th className="w-8 border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  №
                </th>
                <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {kind === 'object' ? 'Объект' : 'Подрядчик'}
                </th>
                <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {formatSnapshotDate(compareDate, latestDate)}
                </th>
                {comparisonEnabled ? (
                  <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Изменение
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.name}
                  tabIndex={onOpen ? 0 : undefined}
                  onClick={onOpen ? () => onOpen(row.name) : undefined}
                  onKeyDown={
                    onOpen
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onOpen(row.name);
                          }
                        }
                      : undefined
                  }
                  title={onOpen ? 'Открыть карточку' : undefined}
                  className={cn(
                    'hover:bg-surface-2/40',
                    onOpen &&
                      'cursor-pointer outline-none transition-colors focus-visible:bg-accent-soft/40',
                  )}
                >
                  <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-muted">
                    {index + 1}
                  </td>
                  <td className="max-w-[260px] border-b border-line/60 px-3 py-2">
                    <p className="truncate font-medium text-ink" title={row.name}>
                      {row.name}
                    </p>
                    <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                      {formatNumber(row.contracts)}{' '}
                      {plural(row.contracts, 'договор', 'договора', 'договоров')}
                    </p>
                  </td>
                  <td
                    className="border-b border-line/60 px-3 py-2 text-right font-medium tabular-nums text-ink"
                    title={formatMoney(row.value)}
                  >
                    {formatMoneyCompact(row.value)}
                  </td>
                  {comparisonEnabled ? (
                    <td className="border-b border-line/60 px-3 py-2 text-right">
                      <p
                        className={cn('font-medium tabular-nums', deltaTone(row.delta))}
                        title={`Было: ${formatMoney(row.baseValue)}`}
                      >
                        {row.delta === 0 ? '—' : signedMoneyCompact(row.delta)}
                      </p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                        было {formatMoneyCompact(row.baseValue)}
                      </p>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
