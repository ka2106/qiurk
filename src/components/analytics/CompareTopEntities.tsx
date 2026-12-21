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
import { tableCellClass, tableHeadCellClass } from '../ui/tableStyles';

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

function deltaTone(value: number, invert = false): string {
  const good = invert ? value < 0 : value > 0;
  const bad = invert ? value > 0 : value < 0;
  if (good) return 'text-success';
  if (bad) return 'text-danger';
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
          <table className="w-full min-w-[440px] border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th className={cn(tableHeadCellClass, 'w-8 text-right')}>№</th>
                <th className={tableHeadCellClass}>
                  {kind === 'object' ? 'Объект' : 'Подрядчик'}
                </th>
                <th className={cn(tableHeadCellClass, 'text-right')}>
                  {formatSnapshotDate(compareDate, latestDate)}
                </th>
                {comparisonEnabled ? (
                  <th className={cn(tableHeadCellClass, 'text-right')}>Изменение</th>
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
                      'cursor-pointer outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40',
                  )}
                >
                  <td className={cn(tableCellClass, 'text-right tabular-nums text-muted')}>
                    {index + 1}
                  </td>
                  <td className={cn(tableCellClass, 'max-w-[260px]')}>
                    <p className="truncate font-medium text-ink" title={row.name}>
                      {row.name}
                    </p>
                    <p className="mt-0.5 text-meta tabular-nums text-muted">
                      {formatNumber(row.contracts)}{' '}
                      {plural(row.contracts, 'договор', 'договора', 'договоров')}
                    </p>
                  </td>
                  <td
                    className={cn(tableCellClass, 'text-right font-medium tabular-nums text-ink')}
                    title={formatMoney(row.value)}
                  >
                    {formatMoneyCompact(row.value)}
                  </td>
                  {comparisonEnabled ? (
                    <td className={cn(tableCellClass, 'text-right')}>
                      <p
                        className={cn(
                          'font-medium tabular-nums',
                          deltaTone(row.delta, metric === 'remainder'),
                        )}
                        title={`Было: ${formatMoney(row.baseValue)}`}
                      >
                        {row.delta === 0 ? '—' : signedMoneyCompact(row.delta)}
                      </p>
                      <p className="mt-0.5 text-meta tabular-nums text-muted">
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
