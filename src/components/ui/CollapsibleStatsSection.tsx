import type { ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadCardUi, saveCardUi } from '../../lib/cardUi';
import { cn } from '../../lib/cn';
import type { SectionStat } from '../../lib/sectionStats';
import { Skeleton } from './Feedback';
import { Tooltip } from './Tooltip';

interface CollapsibleStatsSectionProps {
  title: string;
  icon: LucideIcon;
  tone: string;
  stats: ReadonlyArray<SectionStat>;
  loading: boolean;
  empty: boolean;
  columns?: 2 | 3 | 4 | 5;
  onOpenChange?: (open: boolean) => void;
  onOpenExternal?: () => void;
  openLabel?: string;
  persistKey?: string;
  children?: ReactNode;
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
  onOpenExternal,
  openLabel,
  persistKey,
  children,
}: CollapsibleStatsSectionProps) {
  const [open, setOpen] = useState(() =>
    persistKey ? loadCardUi<boolean>(persistKey, false) : false,
  );

  useEffect(() => {
    if (persistKey) saveCardUi(persistKey, open);
  }, [persistKey, open]);

  const gridClass =
    columns === 5
      ? 'sm:grid-cols-5'
      : columns === 3
        ? 'sm:grid-cols-3'
        : columns === 2
          ? 'sm:grid-cols-2'
          : 'sm:grid-cols-4';

  function toggle() {
    const next = !open;
    setOpen(next);
    onOpenChange?.(next);
  }

  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl border transition-all duration-150',
        open
          ? 'border-line bg-surface shadow-sm'
          : 'border-line/55 bg-surface-2/35 hover:border-line hover:bg-surface-2/55',
      )}
    >
      <div className="flex items-start gap-2 p-3.5 sm:gap-3 sm:p-4">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? 'Свернуть раздел' : 'Развернуть раздел'}
          onClick={toggle}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', tone)}>
            <Icon size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold tracking-[0.01em] text-ink-soft">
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
                    className="flex h-full min-h-[68px] min-w-0 flex-col justify-between gap-1 rounded-xl border border-line/70 bg-surface/80 px-3 py-2.5 text-left"
                  >
                    <span className="block truncate text-[10.5px] font-medium uppercase leading-tight tracking-[0.06em] text-muted">
                      {stat.label}
                    </span>
                    <span className="block truncate whitespace-nowrap text-[14px] font-semibold leading-tight tabular-nums text-ink">
                      {stat.value}
                    </span>
                    <span className="block truncate whitespace-nowrap text-[10px] leading-tight tabular-nums text-muted">
                      {stat.hint ?? '\u00A0'}
                    </span>
                  </span>
                ))}
              </span>
            )}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenExternal ? (
            <Tooltip content={openLabel ?? 'Открыть в отдельной таблице'}>
              <button
                type="button"
                onClick={onOpenExternal}
                aria-label={openLabel ?? 'Открыть в отдельной таблице'}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              >
                <ArrowUpRight size={14} />
                <span className="hidden sm:inline">В реестр</span>
              </button>
            </Tooltip>
          ) : null}
          <Tooltip content={open ? 'Свернуть раздел' : 'Развернуть раздел'}>
            <button
              type="button"
              onClick={toggle}
              aria-label={open ? 'Свернуть раздел' : 'Развернуть раздел'}
              className={cn(
                'grid size-8 place-items-center rounded-lg border border-line bg-surface text-muted transition-all duration-150 hover:border-accent/40 hover:text-accent',
                open && 'border-accent/40 bg-accent-soft text-accent',
              )}
            >
              <ChevronDown
                size={15}
                className={cn('transition-transform duration-150', open && 'rotate-180')}
              />
            </button>
          </Tooltip>
        </div>
      </div>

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
