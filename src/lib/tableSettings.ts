export type TableDensity = 'comfortable' | 'compact';

export const DENSITY_KEY = 'qiurk.table.density';
export const HIDDEN_COLUMNS_KEY = 'qiurk.table.hiddenColumns.v2';

export const COLUMN_LABELS: Record<string, string> = {
  idA: 'ID A',
  object: 'Объект',
  work: 'Работа',
  contractor: 'Подрядчик',
  contract: 'Договор',
  date: 'Дата',
  cost: 'Стоимость',
  paid: 'Оплачено',
  closed: 'Закрыто',
  toClose: 'К закрытию',
};

export const TOGGLEABLE_COLUMNS = Object.keys(COLUMN_LABELS);

export function readDensitySetting(key = DENSITY_KEY): TableDensity {
  try {
    return window.localStorage.getItem(key) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function saveDensitySetting(key: string, value: TableDensity) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // localStorage недоступен
  }
}

export function readHiddenColumnsSetting(
  key: string,
  allowedColumns: Record<string, string>,
  fallback: string[] = [],
): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set(fallback);
    const parsed = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((item) => item in allowedColumns) : fallback,
    );
  } catch {
    return new Set(fallback);
  }
}

export function saveHiddenColumnsSetting(key: string, columns: Set<string>) {
  try {
    window.localStorage.setItem(key, JSON.stringify([...columns]));
  } catch {
    // localStorage недоступен
  }
}

export function clearHiddenColumnsSetting(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // localStorage недоступен
  }
}

export function readDensity() {
  return readDensitySetting(DENSITY_KEY);
}

export function saveDensity(value: TableDensity) {
  saveDensitySetting(DENSITY_KEY, value);
}

export function readHiddenColumns() {
  return readHiddenColumnsSetting(HIDDEN_COLUMNS_KEY, COLUMN_LABELS, ['idA']);
}

export function saveHiddenColumns(columns: Set<string>) {
  saveHiddenColumnsSetting(HIDDEN_COLUMNS_KEY, columns);
}

export function clearHiddenColumns() {
  clearHiddenColumnsSetting(HIDDEN_COLUMNS_KEY);
}
