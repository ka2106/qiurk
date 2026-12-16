import type { ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';
import type { SectionStat } from '../../lib/sectionStats';
import { Skeleton } from './Feedback';

interface CollapsibleStatsSectionProps {
  title: string;
  icon: LucideIcon;
  tone: string;
  stats: ReadonlyArray<SectionStat>;
  loading: boolean;
  empty: boolean;
  columns?: 4 | 5;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

export function CollapsibleStatsSection({
  title,
  icon: Icon,
  tone,
  stats,
  loading,
  empty,
  columns = 4,
  onOpenChange,
  children,
}: CollapsibleStatsSectionProps) {
  const [open, setOpen] = useState(false);

  const gridClass = columns === 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4';

  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl border transition-all duration-150',
        open
          ? 'border-line bg-surface shadow-sm'
          : 'border-line bg-surface-2/40 hover:border-line-strong hover:bg-surface-2/65',
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          onOpenChange?.(next);
        }}
        className="flex w-full items-start gap-3 p-3.5 text-left sm:p-4"
      >
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', tone)}>
          <Icon size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            {title}
          </span>
          {loading ? (
            <span className={cn('mt-3 grid grid-cols-2 gap-2', gridClass)}>
              {Array.from({ length: columns }).map((_, index) => (
                <span
                  key={index}
                  className="block h-[62px] animate-pulse rounded-xl bg-line/55"
                />
              ))}
            </span>
          ) : (
            <span className={cn('mt-3 grid grid-cols-2 gap-2', gridClass)}>
              {stats.map((stat) => (
                <span
                  key={stat.label}
                  className="flex min-w-0 flex-col rounded-xl border border-line/70 bg-surface/80 px-3 py-2"
                >
                  <span
                    className="truncate text-[10px] font-medium uppercase tracking-[0.08em] text-muted"
                    title={stat.label}
                  >
                    {stat.label}
                  </span>
                  <span className="mt-0.5 whitespace-nowrap text-[14px] font-semibold leading-tight tabular-nums text-ink">
                    {stat.value}
                  </span>
                  <span className="mt-0.5 whitespace-nowrap text-[10px] leading-tight tabular-nums text-muted">
                    {stat.hint ?? '\u00A0'}
                  </span>
                </span>
              ))}
            </span>
          )}
        </span>
        <span
          className={cn(
            'mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-surface text-muted transition-all duration-150',
            open && 'rotate-180 border-accent/40 bg-accent-soft text-accent',
          )}
        >
          <ChevronDown size={15} />
        </span>
      </button>

      {open ? (
        <div className="border-t border-line bg-surface p-3.5 sm:p-4">
          {loading ? (
            <Skeleton className="h-16 w-full" />
          ) : empty ? (
            <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
              Нет записей
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-line">{children}</div>
          )}
        </div>
      ) : null}
    </section>
  );
}
