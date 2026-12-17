import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Skeleton } from './Feedback';
import { Tooltip } from './Tooltip';

type StatTone = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneStyles: Record<StatTone, string> = {
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  neutral: 'bg-surface-2 text-muted',
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  loading?: boolean;
  valueTitle?: string;
  size?: 'default' | 'compact';
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  loading = false,
  valueTitle,
  size = 'default',
  className,
}: StatCardProps) {
  const compact = size === 'compact';

  return (
    <div
      aria-busy={loading || undefined}
      className={cn(
        'rounded-card border border-line bg-surface shadow-card',
        compact ? 'p-3 sm:p-3.5' : 'p-4 sm:p-5',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            'font-medium text-muted',
            compact ? 'text-[11px] leading-4' : 'text-[12px] leading-5',
          )}
        >
          {label}
        </p>
        {Icon ? (
          <span
            className={cn(
              'grid shrink-0 place-items-center rounded-xl',
              compact ? 'size-7' : 'size-8',
              toneStyles[tone],
            )}
          >
            <Icon size={compact ? 14 : 16} />
          </span>
        ) : null}
      </div>
      {loading ? (
        <Skeleton className={compact ? 'mt-2 h-5 w-24' : 'mt-3 h-7 w-28'} />
      ) : (
        <Tooltip content={valueTitle ?? ''}>
          <p
            className={cn(
              'w-fit font-semibold leading-none tracking-tight tabular-nums text-ink',
              compact
                ? 'mt-1.5 text-[18px] sm:text-[19px]'
                : 'mt-2.5 text-[22px] sm:text-[24px]',
            )}
          >
            {value}
          </p>
        </Tooltip>
      )}
      {hint ? (
        <div
          className={cn(
            'text-muted',
            compact ? 'mt-1.5 text-[10.5px] leading-3.5' : 'mt-2 text-[11px] leading-4',
          )}
        >
          {hint}
        </div>
      ) : null}
    </div>
  );
}
