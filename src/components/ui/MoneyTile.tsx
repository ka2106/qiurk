import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Tooltip } from './Tooltip';

export function MoneyTile({
  label,
  value,
  valueTitle,
  tone,
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  valueTitle?: string;
  tone?: string;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-line bg-surface-2/55 px-3 py-2.5 transition-colors hover:border-line-strong',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-meta font-medium uppercase tracking-label text-muted">
          {label}
        </p>
        {Icon ? <Icon size={13} className="shrink-0 text-muted" /> : null}
      </div>
      <Tooltip content={valueTitle ?? ''}>
        <p
          className={cn(
            'mt-1 truncate whitespace-nowrap text-title font-semibold tabular-nums sm:text-base',
            tone ?? 'text-ink',
          )}
        >
          {value}
        </p>
      </Tooltip>
    </div>
  );
}
