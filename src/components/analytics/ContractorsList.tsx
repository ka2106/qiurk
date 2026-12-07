import type { CategoryPoint } from '../../data/selectors';
import { formatMoneyCompact, formatNumber, plural } from '../../lib/format';
import { EmptyState } from '../ui/Feedback';
import { Meter } from '../ui/Meter';

export function ContractorsList({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) {
    return <EmptyState title="Нет данных по подрядчикам" />;
  }

  const max = data[0]?.value || 1;

  return (
    <ul className="space-y-3">
      {data.map((item) => (
        <li key={item.name}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-[13px] text-ink" title={item.name}>
              {item.name}
            </span>
            <span className="shrink-0 text-[12px] tabular-nums text-muted">
              {formatMoneyCompact(item.value)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <Meter value={(item.value / max) * 100} className="flex-1" />
            <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-muted">
              {formatNumber(item.count)} {plural(item.count, 'строка', 'строки', 'строк')}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
