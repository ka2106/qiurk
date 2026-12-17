import { useEffect, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { CalendarDays, RotateCcw, Search, Wallet, X } from 'lucide-react';
import type { ContractFilters } from '../../data/selectors';
import type { TableSettings } from '../../hooks/useTableSettings';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/format';
import { STATUS_FILTER_LABELS } from '../../lib/status';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/Controls';
import { DatePicker } from '../ui/DatePicker';
import { Tooltip } from '../ui/Tooltip';
import { TableSettingsControls } from './TableSettingsControls';

const costFilterFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function formatCostFilter(value: string): string {
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isFinite(parsed) ? costFilterFormat.format(parsed) : value;
}

interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

function FilterField({
  label,
  icon: Icon,
  children,
  className,
}: {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        <Icon size={12} className="shrink-0 text-muted/75" />
        {label}
      </span>
      {children}
    </div>
  );
}

export interface FiltersBarProps {
  filters: ContractFilters;
  searchValue: string;
  onSearchChange: (value: string) => void;
  settings: TableSettings;
  onPatch: (patch: Partial<ContractFilters>) => void;
  onReset: () => void;
}

export function FiltersBar({
  filters,
  searchValue,
  onSearchChange,
  settings,
  onPatch,
  onReset,
}: FiltersBarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isDirty =
    Boolean(filters.search) ||
    filters.objects.length > 0 ||
    filters.contractors.length > 0 ||
    filters.works.length > 0 ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    Boolean(filters.costFrom) ||
    Boolean(filters.costTo) ||
    filters.status !== 'active';

  const activeChips: ActiveFilterChip[] = [];
  if (filters.search.trim()) {
    activeChips.push({
      key: 'search',
      label: `Поиск: «${filters.search.trim()}»`,
      onRemove: () => onSearchChange(''),
    });
  }
  for (const value of filters.objects) {
    activeChips.push({
      key: `object:${value}`,
      label: `Объект: ${value}`,
      onRemove: () => onPatch({ objects: filters.objects.filter((item) => item !== value) }),
    });
  }
  for (const value of filters.contractors) {
    activeChips.push({
      key: `contractor:${value}`,
      label: `Подрядчик: ${value}`,
      onRemove: () =>
        onPatch({ contractors: filters.contractors.filter((item) => item !== value) }),
    });
  }
  for (const value of filters.works) {
    activeChips.push({
      key: `work:${value}`,
      label: `Вид работ: ${value}`,
      onRemove: () => onPatch({ works: filters.works.filter((item) => item !== value) }),
    });
  }
  if (filters.dateFrom) {
    activeChips.push({
      key: 'dateFrom',
      label: `Дата от: ${formatDate(filters.dateFrom)}`,
      onRemove: () => onPatch({ dateFrom: '' }),
    });
  }
  if (filters.dateTo) {
    activeChips.push({
      key: 'dateTo',
      label: `Дата до: ${formatDate(filters.dateTo)}`,
      onRemove: () => onPatch({ dateTo: '' }),
    });
  }
  if (filters.costFrom.trim()) {
    activeChips.push({
      key: 'costFrom',
      label: `Стоимость от: ${formatCostFilter(filters.costFrom)}`,
      onRemove: () => onPatch({ costFrom: '' }),
    });
  }
  if (filters.costTo.trim()) {
    activeChips.push({
      key: 'costTo',
      label: `Стоимость до: ${formatCostFilter(filters.costTo)}`,
      onRemove: () => onPatch({ costTo: '' }),
    });
  }
  if (filters.status !== 'active') {
    activeChips.push({
      key: 'status',
      label: `Статус: ${STATUS_FILTER_LABELS[filters.status]}`,
      onRemove: () => onPatch({ status: 'active' }),
    });
  }

  return (
    <div className="border-b border-line bg-gradient-to-b from-surface-2/45 via-surface to-surface px-4 py-3 sm:px-5">
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,1.2fr)_minmax(260px,0.9fr)_minmax(240px,0.8fr)_auto] lg:items-end">
          <FilterField label="Поиск" icon={Search}>
            <TextInput
              ref={searchRef}
              type="search"
              icon={<Search size={16} />}
              placeholder=""
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              trailing={
                searchValue ? (
                  <button
                    type="button"
                    aria-label="Очистить поиск"
                    onClick={() => onSearchChange('')}
                    className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <kbd className="pointer-events-none rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                    /
                  </kbd>
                )
              }
            />
          </FilterField>

          <FilterField label="Период" icon={CalendarDays}>
            <div className="grid grid-cols-2 gap-2">
              <DatePicker
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                onChange={(value) => onPatch({ dateFrom: value })}
              />
              <DatePicker
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                onChange={(value) => onPatch({ dateTo: value })}
              />
            </div>
          </FilterField>

          <FilterField label="Стоимость" icon={Wallet}>
            <div className="grid grid-cols-2 gap-2">
              <TextInput
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="от"
                value={filters.costFrom}
                onChange={(event) => onPatch({ costFrom: event.target.value })}
              />
              <TextInput
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="до"
                value={filters.costTo}
                onChange={(event) => onPatch({ costTo: event.target.value })}
              />
            </div>
          </FilterField>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              onClick={onReset}
              disabled={!isDirty}
              className={cn(
                'h-10 rounded-xl border-line-strong bg-surface px-3.5 text-[13px] shadow-sm transition-all',
                isDirty &&
                  'border-accent/40 bg-accent-soft/50 text-accent hover:-translate-y-px hover:shadow-card',
              )}
            >
              <RotateCcw size={15} />
              Сбросить
              {activeChips.length > 0 ? (
                <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-4 text-on-accent">
                  {activeChips.length}
                </span>
              ) : null}
            </Button>
            <TableSettingsControls settings={settings} />
          </div>
        </div>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
              Применено
            </span>
            {activeChips.map((chip) => (
              <Tooltip key={chip.key} content={`Убрать фильтр: ${chip.label}`}>
                <button
                  type="button"
                  aria-label={`Убрать фильтр ${chip.label}`}
                  onClick={chip.onRemove}
                  className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/70 px-2.5 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/60 hover:bg-accent-soft"
                >
                  <span className="max-w-[220px] truncate">{chip.label}</span>
                  <X
                    size={12}
                    className="shrink-0 text-accent/70 transition-colors group-hover:text-accent"
                  />
                </button>
              </Tooltip>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
