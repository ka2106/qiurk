import { useState } from 'react';

export interface SortState<K extends string> {
  key: K;
  desc: boolean;
}

export function useSortState<K extends string>(initialKey: K, initialDesc = false) {
  const [sort, setSort] = useState<SortState<K>>({ key: initialKey, desc: initialDesc });

  function toggle(key: K) {
    setSort((previous) =>
      previous.key === key ? { key, desc: !previous.desc } : { key, desc: false },
    );
  }

  return { sort, toggle };
}

export function sortByState<T, K extends string>(
  rows: T[],
  sort: SortState<K>,
  getValue: (row: T, key: K) => string | number | null | undefined,
): T[] {
  return [...rows].sort((a, b) => {
    const valueA = getValue(a, sort.key);
    const valueB = getValue(b, sort.key);

    let diff: number;
    if (typeof valueA === 'number' && typeof valueB === 'number') {
      diff = valueA - valueB;
    } else {
      diff = String(valueA ?? '').localeCompare(String(valueB ?? ''), 'ru', { numeric: true });
    }

    return sort.desc ? -diff : diff;
  });
}
