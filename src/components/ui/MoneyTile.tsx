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
        'rounded-xl border border-line bg-surface-2/55 px-3 py-2.5 transition-shadow hover:shadow-sm',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[10.5px] font-medium uppercase tracking-[0.06em] text-muted">
          {label}
        </p>
        {Icon ? <Icon size={13} className="shrink-0 text-muted/70" /> : null}
      </div>
      <Tooltip content={valueTitle ?? ''}>
        <p
          className={cn(
            'mt-1 truncate whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-[16px]',
            tone ?? 'text-ink',
          )}
        >
          {value}
        </p>
      </Tooltip>
    </div>
  );
}
