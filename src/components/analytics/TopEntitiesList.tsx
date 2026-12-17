import type { EntitySummaryRow } from '../../data/selectors';
import { formatMoney, formatMoneyCompact, formatNumber, plural } from '../../lib/format';
import { EmptyState } from '../ui/Feedback';
import { Meter } from '../ui/Meter';
import { Tooltip } from '../ui/Tooltip';

export type TopEntityMetric = 'cost' | 'paid' | 'remainder';

export function TopEntitiesList({
  items,
  metric,
  kind,
  onOpen,
}: {
  items: EntitySummaryRow[];
  metric: TopEntityMetric;
  kind: 'object' | 'contractor';
  onOpen: (name: string) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title={kind === 'object' ? 'Нет данных по объектам' : 'Нет данных по подрядчикам'}
      />
    );
  }

  const valueOf = (item: EntitySummaryRow) =>
    metric === 'cost' ? item.cost : metric === 'paid' ? item.paid : item.remainder;
  const max = Math.max(...items.map(valueOf), 1);
  const entityLabel = kind === 'object' ? 'Объект' : 'Подрядчик';

  return (
    <ul className="space-y-2.5">
      {items.map((item, index) => {
        const value = valueOf(item);
        return (
          <li key={item.name}>
            <Tooltip content={`${entityLabel}: ${item.name} · ${formatMoney(value)}`}>
              <button
                type="button"
                onClick={() => onOpen(item.name)}
                className="group block w-full text-left"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="w-4 shrink-0 text-right text-[10px] tabular-nums text-muted">
                      {index + 1}
                    </span>
                    <span className="truncate text-[12px] font-medium text-ink transition-colors group-hover:text-accent group-hover:underline">
                      {item.name}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] font-semibold tabular-nums text-ink">
                    {formatMoneyCompact(value)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 pl-6">
                  <Meter
                    value={(Math.max(value, 0) / max) * 100}
                    className="flex-1"
                    barClassName={
                      metric === 'remainder'
                        ? 'bg-warning'
                        : metric === 'paid'
                          ? 'bg-accent'
                          : 'bg-info'
                    }
                  />
                  <span className="w-14 shrink-0 text-right text-[10px] tabular-nums text-muted">
                    {formatNumber(item.contracts)}{' '}
                    {plural(item.contracts, 'дог.', 'дог.', 'дог.')}
                  </span>
                </div>
              </button>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}
