import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { SortState } from '../../lib/sort';

export interface SortableThProps<K extends string> {
  label: ReactNode;
  sortKey: K;
  sort: SortState<K>;
  onSort: (key: K) => void;
  className?: string;
  alignRight?: boolean;
}

export function SortableTh<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  className,
  alignRight = false,
}: SortableThProps<K>) {
  const active = sort.key === sortKey;
  const labelText = typeof label === 'string' ? label : '';

  return (
    <th
      className={cn(className, alignRight && 'text-right')}
      aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={labelText ? `Сортировать: ${labelText}` : undefined}
        className={cn(
          'inline-flex w-full items-center gap-1 text-meta font-semibold uppercase tracking-label transition-colors hover:text-ink',
          alignRight && 'justify-end',
          active ? 'text-accent' : 'text-muted',
        )}
      >
        {label}
        {active ? (
          sort.desc ? (
            <ChevronDown size={13} className="shrink-0" />
          ) : (
            <ChevronUp size={13} className="shrink-0" />
          )
        ) : null}
      </button>
    </th>
  );
}
