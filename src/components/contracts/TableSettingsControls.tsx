import * as Checkbox from '@radix-ui/react-checkbox';
import * as Popover from '@radix-ui/react-popover';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import type { TableSettings } from '../../hooks/useTableSettings';
import { cn } from '../../lib/cn';
import { COLUMN_LABELS, TOGGLEABLE_COLUMNS } from '../../lib/tableSettings';

export function TableSettingsControls({
  settings,
  columns = TOGGLEABLE_COLUMNS,
  columnLabels = COLUMN_LABELS,
}: {
  settings: TableSettings;
  columns?: readonly string[];
  columnLabels?: Record<string, string>;
}) {
  const { density, changeDensity, hiddenColumns, toggleColumn, showAllColumns } = settings;
  const visibleCount = columns.length - [...hiddenColumns].filter((id) => columns.includes(id)).length;

  return (
    <>
      <div className="flex h-10 items-center rounded-xl border border-line-strong bg-surface p-1 text-[12px] shadow-sm">
        <button
          type="button"
          onClick={() => changeDensity('compact')}
          aria-pressed={density === 'compact'}
          className={cn(
            'h-full rounded-lg px-3 font-medium transition-colors',
            density === 'compact' ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink',
          )}
        >
          Компактно
        </button>
        <button
          type="button"
          onClick={() => changeDensity('comfortable')}
          aria-pressed={density === 'comfortable'}
          className={cn(
            'h-full rounded-lg px-3 font-medium transition-colors',
            density === 'comfortable'
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:text-ink',
          )}
        >
          Комфортно
        </button>
      </div>

      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-3.5 text-[13px] font-medium text-ink-soft shadow-sm transition-colors hover:-translate-y-px hover:shadow-card hover:text-ink"
          >
            <SlidersHorizontal size={13} />
            Колонки
            {visibleCount < columns.length ? (
              <span className="rounded-full bg-surface-2 px-1.5 text-[10px] tabular-nums text-muted">
                {visibleCount}
              </span>
            ) : null}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            className="pop-in z-50 w-[220px] rounded-2xl border border-line bg-surface p-2 shadow-pop outline-none"
          >
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                Колонки
              </span>
              {visibleCount < columns.length ? (
                <button
                  type="button"
                  onClick={showAllColumns}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-accent hover:underline"
                >
                  <X size={11} />
                  Показать все
                </button>
              ) : null}
            </div>
            <div className="space-y-0.5">
              {columns.map((columnId) => {
                const visible = !hiddenColumns.has(columnId);
                return (
                  <div
                    key={columnId}
                    role="option"
                    aria-selected={visible}
                    tabIndex={0}
                    onClick={() => toggleColumn(columnId)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        toggleColumn(columnId);
                      }
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[12px] text-ink-soft outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
                  >
                    <Checkbox.Root
                      checked={visible}
                      onCheckedChange={() => toggleColumn(columnId)}
                      onClick={(event) => event.stopPropagation()}
                      className="grid size-4 shrink-0 place-items-center rounded-[5px] border border-line-strong bg-surface outline-none transition-all data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-on-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                    >
                      <Checkbox.Indicator>
                        <Check size={11} strokeWidth={3.5} />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    {columnLabels[columnId]}
                  </div>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
