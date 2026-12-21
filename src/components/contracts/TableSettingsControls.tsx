import * as Checkbox from '@radix-ui/react-checkbox';
import * as Popover from '@radix-ui/react-popover';
import { Check, SlidersHorizontal } from 'lucide-react';
import type { TableSettings } from '../../hooks/useTableSettings';
import { COLUMN_LABELS, TOGGLEABLE_COLUMNS, type TableDensity } from '../../lib/tableSettings';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';

const DENSITY_OPTIONS: ReadonlyArray<{ value: TableDensity; label: string }> = [
  { value: 'compact', label: 'Компактно' },
  { value: 'comfortable', label: 'Комфортно' },
];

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
      <SegmentedControl<TableDensity>
        value={density}
        options={DENSITY_OPTIONS}
        onChange={changeDensity}
        ariaLabel="Плотность таблицы"
        size="md"
        className="h-10"
      />

      <Popover.Root>
        <Popover.Trigger asChild>
          <Button variant="secondary" size="md" className="px-3.5 text-control text-ink-soft">
            <SlidersHorizontal size={14} />
            Колонки
            {visibleCount < columns.length ? (
              <span className="rounded-full bg-surface-2 px-1.5 text-meta tabular-nums text-muted">
                {visibleCount}
              </span>
            ) : null}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            className="pop-in z-50 w-[220px] rounded-card border border-line bg-surface p-2 shadow-pop outline-none"
          >
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-meta font-semibold uppercase tracking-label text-muted">
                Колонки
              </span>
              {visibleCount < columns.length ? (
                <button
                  type="button"
                  onClick={showAllColumns}
                  className="inline-flex items-center gap-1 text-meta font-medium text-accent hover:underline"
                >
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
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-ink-soft outline-none transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40"
                  >
                    <Checkbox.Root
                      checked={visible}
                      onCheckedChange={() => toggleColumn(columnId)}
                      onClick={(event) => event.stopPropagation()}
                      className="grid size-4 shrink-0 place-items-center rounded-md border border-line-strong bg-surface outline-none transition-all data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-on-accent focus-visible:ring-2 focus-visible:ring-accent/30"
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
