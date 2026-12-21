import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, FileText, Layers, MapPin, Users } from 'lucide-react';
import type { ContractFilters, StatusCounts, TableRowStats } from '../../data/selectors';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import {
  STATUS_FILTER_LABELS,
  STATUS_GROUPS,
  type StatusGroup,
} from '../../lib/status';
import { MultiSelect } from '../ui/MultiSelect';
import {
  tileContentClass,
  tileHintClass,
  tileIconClass,
  tileInteractiveClass,
  tileLabelClass,
  tileLabelRowClass,
  tileValueClass,
} from '../ui/tileStyles';
import { Tooltip } from '../ui/Tooltip';

export interface TableStatsProps {
  stats: TableRowStats;
  objectOptions: string[];
  contractorOptions: string[];
  workOptions: string[];
  filters: ContractFilters;
  statusCounts: StatusCounts;
  onPatch: (patch: Partial<ContractFilters>) => void;
}

const STATUS_OPTIONS: ReadonlyArray<{ value: StatusGroup; label: string }> = [
  { value: 'all', label: 'Все' },
  ...STATUS_GROUPS,
];

function StatusTile({
  value,
  status,
  counts,
  onChange,
}: {
  value: string;
  status: StatusGroup;
  counts: StatusCounts;
  onChange: (status: StatusGroup) => void;
}) {
  const [open, setOpen] = useState(false);
  const isDefault = status === 'active';

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip content={`Статус: ${STATUS_FILTER_LABELS[status]} — нажмите для выбора`}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={`Статус: ${STATUS_FILTER_LABELS[status]} — нажмите для выбора`}
            className={cn(
              tileInteractiveClass,
              'data-[state=open]:border-accent data-[state=open]:ring-4 data-[state=open]:ring-accent/15',
              isDefault ? 'border-line bg-surface' : 'border-accent/50 bg-accent-soft/30',
            )}
          >
            <span className={cn(tileIconClass, 'bg-accent-soft text-accent')}>
              <FileText size={14} className="sm:hidden" />
              <FileText size={16} className="hidden sm:block" />
            </span>
            <span className={tileContentClass}>
              <span className={tileLabelRowClass}>
                <span className={cn(tileLabelClass, 'min-w-0 flex-1')}>Договоров</span>
              </span>
              <span className={tileValueClass}>{value}</span>
              <span className={tileHintClass}>нажмите для фильтра</span>
            </span>
            <ChevronDown
              size={15}
              className="mt-0.5 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
            />
          </button>
        </Popover.Trigger>
      </Tooltip>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="pop-in z-50 w-[260px] rounded-2xl border border-line bg-surface p-2 shadow-pop outline-none"
        >
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            Статус договоров
          </p>
          <div className="space-y-0.5">
            {STATUS_OPTIONS.map((option) => {
              const active = status === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[12px] transition-colors',
                    active
                      ? 'bg-accent-soft/70 text-ink'
                      : 'text-ink-soft hover:bg-surface-2',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded-md border transition-colors',
                      active
                        ? 'border-accent bg-accent text-on-accent'
                        : 'border-line-strong bg-surface',
                    )}
                  >
                    {active ? <Check size={11} strokeWidth={3.5} /> : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  <span
                    className={cn(
                      'inline-flex h-6 min-w-[2.75rem] shrink-0 items-center justify-end rounded-lg px-2 text-[11px] font-semibold tabular-nums transition-colors',
                      active
                        ? 'bg-surface/80 text-accent ring-1 ring-inset ring-accent/25'
                        : 'bg-surface-2/80 text-muted',
                    )}
                  >
                    {formatNumber(option.value === 'all' ? counts.total : counts[option.value])}
                  </span>
                </button>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function TableStats({
  stats,
  objectOptions,
  contractorOptions,
  workOptions,
  filters,
  statusCounts,
  onPatch,
}: TableStatsProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 border-b border-line bg-gradient-to-r from-surface-2/60 via-surface to-surface-2/40 px-4 py-3 sm:grid-cols-4 sm:px-5">
      <StatusTile
        value={formatNumber(stats.contracts)}
        status={filters.status}
        counts={statusCounts}
        onChange={(status) => onPatch({ status })}
      />

      <MultiSelect
        tile={{
          icon: Users,
          label: 'Подрядчиков',
          tone: 'bg-success-soft text-success',
          value: formatNumber(stats.contractors),
          hint: 'нажмите для фильтра',
        }}
        options={contractorOptions}
        selected={filters.contractors}
        onChange={(contractors) => onPatch({ contractors })}
        placeholder="Все подрядчики"
        searchPlaceholder="Поиск подрядчика…"
      />

      <MultiSelect
        tile={{
          icon: MapPin,
          label: 'Объектов',
          tone: 'bg-info-soft text-info',
          value: formatNumber(stats.objects),
          hint: 'нажмите для фильтра',
        }}
        options={objectOptions}
        selected={filters.objects}
        onChange={(objects) => onPatch({ objects })}
        placeholder="Все объекты"
        searchPlaceholder="Поиск объекта…"
      />

      <MultiSelect
        tile={{
          icon: Layers,
          label: 'Видов работ',
          tone: 'bg-warning-soft text-warning',
          value: formatNumber(stats.works),
          hint: 'нажмите для фильтра',
        }}
        options={workOptions}
        selected={filters.works}
        onChange={(works) => onPatch({ works })}
        placeholder="Все виды работ"
        searchPlaceholder="Поиск вида работ…"
      />
    </div>
  );
}
