import { useMemo, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Search, X, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import { controlClass } from './Controls';
import {
  tileContentClass,
  tileHintClass,
  tileIconClass,
  tileInteractiveClass,
  tileLabelClass,
  tileLabelRowClass,
  tileValueClass,
} from './tileStyles';
import { Tooltip } from './Tooltip';

export interface MultiSelectTile {
  icon: LucideIcon;
  label: string;
  tone: string;
  value: string;
  hint?: string;
}

export interface MultiSelectProps {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  searchPlaceholder?: string;
  tile?: MultiSelectTile;
}

export function MultiSelect({
  options,
  selected,
  onChange,
  placeholder,
  searchPlaceholder = 'Поиск…',
  tile,
}: MultiSelectProps) {
  const TileIcon = tile?.icon;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => option.toLowerCase().includes(q));
  }, [options, query]);

  const label =
    selected.length === 0
      ? placeholder
      : selected.length === 1
        ? selected[0]
        : `Выбрано: ${selected.length}`;

  function toggle(value: string) {
    if (selectedSet.has(value)) onChange(selected.filter((item) => item !== value));
    else onChange([...selected, value]);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery('');
      }}
    >
      {tile ? (
        <Tooltip
          content={
            selected.length > 0
              ? `${tile.label}: ${selected.join(', ')}`
              : `${tile.label}: нажмите для выбора`
          }
        >
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={
                selected.length > 0
                  ? `${tile.label}: ${selected.join(', ')}`
                  : `${tile.label}: нажмите для выбора`
              }
              className={cn(
                tileInteractiveClass,
                'data-[state=open]:border-accent data-[state=open]:ring-4 data-[state=open]:ring-accent/15',
                selected.length > 0
                  ? 'border-accent/50 bg-accent-soft/30'
                  : 'border-line bg-surface',
              )}
            >
              {TileIcon ? (
                <span className={cn(tileIconClass, tile.tone)}>
                  <TileIcon size={14} className="sm:hidden" />
                  <TileIcon size={16} className="hidden sm:block" />
                </span>
              ) : null}
              <span className={tileContentClass}>
                <span className={tileLabelRowClass}>
                  <span className={cn(tileLabelClass, 'min-w-0 flex-1')}>{tile.label}</span>
                  {selected.length > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-none tabular-nums text-on-accent shadow-sm">
                      {formatNumber(selected.length)}
                    </span>
                  ) : null}
                </span>
                <span className={tileValueClass}>{tile.value}</span>
                <span className={tileHintClass}>
                  {selected.length > 0
                    ? selected.length === 1
                      ? selected[0]
                      : `выбрано: ${formatNumber(selected.length)}`
                    : tile.hint ?? '\u00A0'}
                </span>
              </span>
              <ChevronDown
                size={15}
                className="mt-0.5 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
              />
            </button>
          </Popover.Trigger>
        </Tooltip>
      ) : (
        <Tooltip content={selected.length > 0 ? selected.join(', ') : placeholder}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={selected.length > 0 ? selected.join(', ') : placeholder}
              className={cn(
                controlClass,
                'group flex cursor-pointer items-center justify-between gap-2 text-left transition-all duration-150 data-[state=open]:border-accent data-[state=open]:bg-surface data-[state=open]:ring-4 data-[state=open]:ring-accent/15',
                selected.length === 0 && 'text-muted',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{label}</span>
                {selected.length > 1 ? (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft px-1.5 text-[10px] font-semibold leading-none tabular-nums text-accent">
                    {formatNumber(selected.length)}
                  </span>
                ) : null}
              </span>
              <ChevronDown
                size={16}
                className="shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
              />
            </button>
          </Popover.Trigger>
        </Tooltip>
      )}

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="pop-in z-50 w-[var(--radix-popover-trigger-width)] min-w-[min(290px,calc(100vw-24px))] rounded-2xl border border-line bg-surface p-2 shadow-pop outline-none"
        >
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={searchPlaceholder}
              placeholder=""
              className="h-9 w-full rounded-xl border border-line bg-surface-2/50 pl-8 pr-8 text-[12px] text-ink outline-none transition-all placeholder:text-muted/70 focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15"
            />
            {query ? (
              <button
                type="button"
                aria-label="Очистить поиск"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          <div
            className="mt-1.5 max-h-64 space-y-0.5 overflow-y-auto pr-0.5"
            role="listbox"
            aria-multiselectable
          >
            {filtered.length === 0 ? (
              <p className="px-2 py-5 text-center text-[12px] text-muted">Ничего не найдено</p>
            ) : (
              filtered.map((option) => {
                const checked = selectedSet.has(option);
                return (
                  <div
                    key={option}
                    role="option"
                    aria-selected={checked}
                    tabIndex={0}
                    onClick={() => toggle(option)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        toggle(option);
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[12px] outline-none transition-colors',
                      checked
                        ? 'bg-accent-soft/70 text-ink'
                        : 'text-ink-soft hover:bg-surface-2 focus-visible:bg-surface-2',
                    )}
                  >
                    <Checkbox.Root
                      checked={checked}
                      onCheckedChange={() => toggle(option)}
                      onClick={(event) => event.stopPropagation()}
                      className="grid size-4 shrink-0 place-items-center rounded-[5px] border border-line-strong bg-surface outline-none transition-all data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-on-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                    >
                      <Checkbox.Indicator>
                        <Check size={11} strokeWidth={3.5} />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="min-w-0 flex-1 truncate">{option}</span>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-1.5 flex items-center justify-between border-t border-line px-1.5 pt-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
              {selected.length > 0 ? (
                <>
                  Выбрано:
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1.5 text-[10px] font-semibold leading-none tabular-nums text-accent">
                    {formatNumber(selected.length)}
                  </span>
                </>
              ) : (
                'Ничего не выбрано'
              )}
            </span>
            {selected.length > 0 ? (
              <button
                type="button"
                onClick={() => onChange([])}
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                <X size={11} />
                Очистить
              </button>
            ) : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
