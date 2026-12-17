import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Skeleton } from './Feedback';
import {
  tileBaseClass,
  tileContentClass,
  tileHintClass,
  tileIconClass,
  tileLabelClass,
  tileValueClass,
} from './tileStyles';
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
        tileBaseClass,
        'flex h-full w-full items-start gap-2 p-2.5 sm:gap-3 sm:p-3.5 lg:p-4',
        className,
      )}
    >
      {Icon ? (
        <span className={cn(tileIconClass, toneStyles[tone])}>
          <Icon size={15} className="sm:hidden" />
          <Icon size={16} className="hidden sm:block" />
        </span>
      ) : null}
      <div className={tileContentClass}>
        <p className={tileLabelClass}>{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-5 w-24" />
        ) : (
          <Tooltip content={valueTitle ?? ''}>
            <p className={tileValueClass}>{value}</p>
          </Tooltip>
        )}
        {hint ? <div className={tileHintClass}>{hint}</div> : null}
      </div>
    </div>
  );
}
