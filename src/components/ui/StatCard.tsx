import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Skeleton } from './Feedback';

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
  className,
}: StatCardProps) {
  return (
    <div
      aria-busy={loading || undefined}
      className={cn(
        'rounded-card border border-line bg-surface p-4 shadow-card sm:p-5',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12px] font-medium leading-5 text-muted">{label}</p>
        {Icon ? (
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-xl', toneStyles[tone])}>
            <Icon size={16} />
          </span>
        ) : null}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-28" />
      ) : (
        <p
          title={valueTitle}
          className="mt-2.5 text-[22px] font-semibold leading-none tracking-tight tabular-nums text-ink sm:text-[24px]"
        >
          {value}
        </p>
      )}
      {hint ? <div className="mt-2 text-[11px] leading-4 text-muted">{hint}</div> : null}
    </div>
  );
}
