import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  CalendarDays,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { ContractFilters, StatusCounts } from '../../data/selectors';
import { cn } from '../../lib/cn';
import { formatDate, formatNumber } from '../../lib/format';
import { STATUS_GROUPS, type StatusGroup } from '../../lib/status';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/Controls';
import { DatePicker } from '../ui/DatePicker';
import { MultiSelect } from '../ui/MultiSelect';

const STATUS_FILTER_LABELS: Record<StatusGroup, string> = {
  all: 'Все',
  active: 'Законтрактованные',
  're-signed': 'Переподписан',
  terminated: 'Расторгнутые',
  other: 'Прочие',
};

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
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        <Icon size={12} className="shrink-0 text-muted/75" />
        {label}
      </span>
      {children}
    </div>
  );
}

interface StatusChipProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}

function StatusChip({ label, count, active, onClick }: StatusChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all duration-150',
        active
          ? 'border-accent/60 bg-accent-soft text-accent shadow-[0_4px_14px_-6px_var(--c-accent)]'
          : 'border-line bg-surface text-muted hover:-translate-y-px hover:border-line-strong hover:text-ink hover:shadow-sm',
      )}
    >
      {label}
      <span
        className={cn(
          'rounded-full px-1.5 text-[10px] font-semibold tabular-nums',
          active ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted',
        )}
      >
        {formatNumber(count)}
      </span>
    </button>
  );
}

export interface FiltersBarProps {
  filters: ContractFilters;
  searchValue: string;
  onSearchChange: (value: string) => void;
  objectOptions: string[];
  contractorOptions: string[];
  workOptions: string[];
  statusCounts: StatusCounts;
  resultCount: number;
  totalCount: number;
  onPatch: (patch: Partial<ContractFilters>) => void;
  onReset: () => void;
}

export function FiltersBar({
  filters,
  searchValue,
  onSearchChange,
  objectOptions,
  contractorOptions,
  workOptions,
  statusCounts,
  resultCount,
  totalCount,
  onPatch,
  onReset,
}: FiltersBarProps) {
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
    <div className="border-b border-line bg-gradient-to-b from-surface-2/45 via-surface to-surface px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <FilterField label="Поиск" icon={Search} className="flex-1">
            <TextInput
              type="search"
              icon={<Search size={16} />}
              placeholder="id, объект, работа, договор, подрядчик…"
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
                ) : null
              }
            />
          </FilterField>
          <Button
            onClick={onReset}
            disabled={!isDirty}
            className={cn(
              'rounded-xl border-line-strong bg-surface text-[13px] shadow-sm transition-all sm:mb-px',
              isDirty && 'hover:-translate-y-px hover:shadow-card',
            )}
          >
            <RotateCcw size={15} />
            Сбросить
          </Button>
        </div>

        <div className="rounded-2xl border border-line/80 bg-surface-2/35 p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <FilterField label="Объект" icon={MapPin}>
              <MultiSelect
                options={objectOptions}
                selected={filters.objects}
                onChange={(objects) => onPatch({ objects })}
                placeholder="Все объекты"
                searchPlaceholder="Поиск объекта…"
              />
            </FilterField>
            <FilterField label="Подрядчик" icon={Users}>
              <MultiSelect
                options={contractorOptions}
                selected={filters.contractors}
                onChange={(contractors) => onPatch({ contractors })}
                placeholder="Все подрядчики"
                searchPlaceholder="Поиск подрядчика…"
              />
            </FilterField>
            <FilterField label="Вид работ" icon={Layers}>
              <MultiSelect
                options={workOptions}
                selected={filters.works}
                onChange={(works) => onPatch({ works })}
                placeholder="Все виды работ"
                searchPlaceholder="Поиск вида работ…"
              />
            </FilterField>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line/70 pt-3 lg:grid-cols-4">
            <FilterField label="Дата от" icon={CalendarDays}>
              <DatePicker
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                onChange={(value) => onPatch({ dateFrom: value })}
              />
            </FilterField>
            <FilterField label="Дата до" icon={CalendarDays}>
              <DatePicker
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                onChange={(value) => onPatch({ dateTo: value })}
              />
            </FilterField>
            <FilterField label="Стоимость от" icon={Wallet}>
              <TextInput
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="0"
                value={filters.costFrom}
                onChange={(event) => onPatch({ costFrom: event.target.value })}
              />
            </FilterField>
            <FilterField label="Стоимость до" icon={Wallet}>
              <TextInput
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="∞"
                value={filters.costTo}
                onChange={(event) => onPatch({ costTo: event.target.value })}
              />
            </FilterField>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            <SlidersHorizontal size={12} className="text-muted/75" />
            Статус
          </span>
          <StatusChip
            label="Все"
            count={statusCounts.total}
            active={filters.status === 'all'}
            onClick={() => onPatch({ status: 'all' })}
          />
          {STATUS_GROUPS.map((group) => (
            <StatusChip
              key={group.value}
              label={group.label}
              count={statusCounts[group.value]}
              active={filters.status === group.value}
              onClick={() => onPatch({ status: group.value as StatusGroup })}
            />
          ))}
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] text-muted shadow-sm"
            aria-live="polite"
          >
            Найдено <b className="font-semibold text-ink">{formatNumber(resultCount)}</b> из{' '}
            {formatNumber(totalCount)}
          </span>
        </div>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-3">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
              Применено
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-label={`Убрать фильтр ${chip.label}`}
                title={`Убрать фильтр: ${chip.label}`}
                onClick={chip.onRemove}
                className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/70 px-2.5 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/60 hover:bg-accent-soft"
              >
                <span className="max-w-[220px] truncate">{chip.label}</span>
                <X
                  size={12}
                  className="shrink-0 text-accent/70 transition-colors group-hover:text-accent"
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
