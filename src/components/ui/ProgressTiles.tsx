import { cn } from '../../lib/cn';
import { formatPercent } from '../../lib/format';
import { Meter } from './Meter';

export interface ProgressTileItem {
  label: string;
  shortLabel?: string;
  percent: number;
  hint: string;
  barClassName?: string;
  loading?: boolean;
  tone?: string;
}

export function ProgressTiles({ items }: { items: ProgressTileItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-line bg-surface-2/40 px-3.5 py-3"
        >
          <p className="text-[11px] font-medium text-muted">{item.label}</p>
          <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
            <Meter
              value={item.loading ? 0 : item.percent}
              thickness="md"
              barClassName={item.barClassName}
            />
            <span
              className={cn(
                'text-[13px] font-semibold leading-none tracking-tight tabular-nums',
                item.tone ?? 'text-ink',
              )}
            >
              {item.loading ? '…' : formatPercent(item.percent)}
            </span>
          </div>
          <p className="mt-1.5 truncate whitespace-nowrap text-[11px] leading-4 tabular-nums text-muted">
            {item.hint}
          </p>
        </div>
      ))}
    </div>
  );
}
