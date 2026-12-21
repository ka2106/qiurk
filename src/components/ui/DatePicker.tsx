import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, X } from 'lucide-react';
import { DayPicker, type Matcher } from 'react-day-picker';
import { ru } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { cn } from '../../lib/cn';
import { controlClass } from './Controls';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function parseIso(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatRu(value: string): string {
  const date = parseIso(value);
  if (!date) return '';
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  ariaLabel?: string;
  availableDates?: readonly string[];
  clearable?: boolean;
  formatValue?: (value: string) => string;
  todayDate?: string;
  showToday?: boolean;
  className?: string;
  triggerClassName?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'дд.мм.гггг',
  min,
  max,
  ariaLabel,
  availableDates,
  clearable = true,
  formatValue,
  todayDate,
  showToday = true,
  className,
  triggerClassName,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIso(value);
  const availableSet = availableDates ? new Set(availableDates) : null;
  const markedDates = availableDates
    ? availableDates
        .map(parseIso)
        .filter((date): date is Date => Boolean(date))
    : [];
  const displayValue = value ? (formatValue ? formatValue(value) : formatRu(value)) : placeholder;

  const disabled: Matcher[] = [];
  const minDate = min ? parseIso(min) : undefined;
  const maxDate = max ? parseIso(max) : undefined;
  if (minDate) disabled.push({ before: minDate });
  if (maxDate) disabled.push({ after: maxDate });
  if (availableSet) disabled.push((date: Date) => !availableSet.has(toIso(date)));

  function select(date: Date | undefined) {
    if (!date) return;
    onChange(toIso(date));
    setOpen(false);
  }

  const todayTarget = todayDate
    ? parseIso(todayDate)
    : availableDates && availableDates.length > 0
      ? parseIso(availableDates[availableDates.length - 1])
      : new Date();

  return (
    <div className={cn('relative', className)}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={ariaLabel ?? displayValue}
            className={cn(
              triggerClassName ?? controlClass,
              'flex cursor-pointer items-center justify-between gap-2 text-left',
              value && clearable ? 'pr-9' : null,
              !value && 'text-muted',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <CalendarDays size={15} className="shrink-0 text-muted" />
              <span className="truncate">{displayValue}</span>
            </span>
          </button>
        </Popover.Trigger>

        {value && clearable ? (
          <button
            type="button"
            aria-label="Очистить дату"
            onClick={() => onChange('')}
            className="absolute right-2.5 top-1/2 z-10 grid size-6 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X size={13} />
          </button>
        ) : null}

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="qiurk-datepicker pop-in z-50 rounded-2xl border border-line bg-surface p-3 shadow-pop outline-none"
          >
            <DayPicker
              mode="single"
              selected={selected}
              onSelect={select}
              locale={ru}
              weekStartsOn={1}
              defaultMonth={selected}
              today={todayDate ? parseIso(todayDate) : undefined}
              disabled={disabled.length > 0 ? disabled : undefined}
              modifiers={availableSet ? { hasValue: markedDates } : undefined}
              modifiersClassNames={availableSet ? { hasValue: 'rdp-has-value' } : undefined}
              showOutsideDays
              fixedWeeks
              className="rdp-root"
            />
            {showToday || (value && clearable) ? (
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-2">
                {showToday ? (
                  <button
                    type="button"
                    onClick={() => select(todayTarget)}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent-soft"
                  >
                    Сегодня
                  </button>
                ) : (
                  <span />
                )}
                {value && clearable ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <X size={11} />
                    Очистить
                  </button>
                ) : null}
              </div>
            ) : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
