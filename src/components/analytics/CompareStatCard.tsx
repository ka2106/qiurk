import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  formatMoneyCompact,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import type { MetricFormat } from '../../lib/snapshotCompare';
import { metricDeltaClass } from '../../lib/snapshotCompare';
import {
  tileBaseClass,
  tileContentClass,
  tileIconClass,
  tileLabelClass,
  tileValueClass,
} from '../ui/tileStyles';
import { DeltaTriangle } from '../ui/DeltaTriangle';
import { Tooltip } from '../ui/Tooltip';

export type CompareTileTone = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface CompareTileDelta {
  value: number;
  format: MetricFormat;
  suffix?: string;
  invert?: boolean;
}

const toneStyles: Record<CompareTileTone, string> = {
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  neutral: 'bg-surface-2 text-muted',
};

function signedValue(delta: number, format: MetricFormat): string {
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  const absolute = Math.abs(delta);
  if (format === 'money') return `${sign}${formatMoneyCompact(absolute)}`;
  if (format === 'percent') return `${sign}${formatPercent(absolute)}`;
  return `${sign}${formatNumber(absolute)}`;
}

export function CompareStatCard({
  label,
  value,
  valueTitle,
  deltas,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  valueTitle?: string;
  deltas: readonly CompareTileDelta[];
  icon?: LucideIcon;
  tone?: CompareTileTone;
}) {
  return (
    <div className={cn(tileBaseClass, 'flex h-full w-full items-start gap-2 p-2.5 sm:gap-3 sm:p-3.5 lg:p-4')}>
      {Icon ? (
        <span className={cn(tileIconClass, toneStyles[tone])}>
          <Icon size={15} className="sm:hidden" />
          <Icon size={16} className="hidden sm:block" />
        </span>
      ) : null}
      <div className={tileContentClass}>
        <p className={tileLabelClass}>{label}</p>
        <Tooltip content={valueTitle ?? ''}>
          <p className={tileValueClass}>{value}</p>
        </Tooltip>
        {deltas.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-meta leading-4 sm:text-meta">
            {deltas.map((delta, index) => (
              <span
                key={index}
                className={cn(
                  'inline-flex items-center gap-1.5 font-semibold tabular-nums',
                  metricDeltaClass(delta.value, delta.invert),
                )}
              >
                {delta.value !== 0 ? (
                  <DeltaTriangle direction={delta.value > 0 ? 'up' : 'down'} />
                ) : null}
                {signedValue(delta.value, delta.format)}
                {delta.suffix ?? ''}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
