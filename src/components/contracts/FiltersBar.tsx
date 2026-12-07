import { RotateCcw, Search } from 'lucide-react';
import type { ContractFilters, StatusCounts } from '../../data/selectors';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import { STATUS_GROUPS, type StatusGroup } from '../../lib/status';
import { Button } from '../ui/Button';
import { Field, Select, TextInput } from '../ui/Controls';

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
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
        active
          ? 'border-accent bg-accent-soft text-accent'
          : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
      )}
    >
      {label}
      <span
        className={cn(
          'rounded-full px-1.5 text-[10px] tabular-nums',
          active ? 'bg-accent/15' : 'bg-surface-2',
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
  statusCounts,
  resultCount,
  totalCount,
  onPatch,
  onReset,
}: FiltersBarProps) {
  const isDirty =
    Boolean(filters.search) ||
    Boolean(filters.object) ||
    Boolean(filters.contractor) ||
    filters.status !== 'all';

  return (
    <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <Field label="Поиск">
            <TextInput
              type="search"
              icon={<Search size={16} />}
              placeholder="id, объект, работа, договор, подрядчик…"
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[540px]">
          <Field label="Объект">
            <Select
              value={filters.object}
              onChange={(event) => onPatch({ object: event.target.value })}
            >
              <option value="">Все объекты</option>
              {objectOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Подрядчик">
            <Select
              value={filters.contractor}
              onChange={(event) => onPatch({ contractor: event.target.value })}
            >
              <option value="">Все подрядчики</option>
              {contractorOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Button onClick={onReset} disabled={!isDirty} className="lg:mb-px">
          <RotateCcw size={15} />
          Сбросить
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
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
        <span className="ml-auto text-[12px] text-muted" aria-live="polite">
          Найдено <b className="font-semibold text-ink">{formatNumber(resultCount)}</b> из{' '}
          {formatNumber(totalCount)}
        </span>
      </div>
    </div>
  );
}
