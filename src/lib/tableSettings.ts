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

export function readDensity(): TableDensity {
  try {
    return window.localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function saveDensity(value: TableDensity) {
  try {
    window.localStorage.setItem(DENSITY_KEY, value);
  } catch {
    // localStorage недоступен
  }
}

export function readHiddenColumns(): Set<string> {
  try {
    const raw = window.localStorage.getItem(HIDDEN_COLUMNS_KEY);
    if (!raw) return new Set(['idA']);
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => item in COLUMN_LABELS) : ['idA']);
  } catch {
    return new Set(['idA']);
  }
}

export function saveHiddenColumns(columns: Set<string>) {
  try {
    window.localStorage.setItem(HIDDEN_COLUMNS_KEY, JSON.stringify([...columns]));
  } catch {
    // localStorage недоступен
  }
}

export function clearHiddenColumns() {
  try {
    window.localStorage.removeItem(HIDDEN_COLUMNS_KEY);
  } catch {
    // localStorage недоступен
  }
}
