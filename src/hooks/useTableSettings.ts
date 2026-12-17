import { useState } from 'react';
import {
  clearHiddenColumnsSetting,
  COLUMN_LABELS,
  DENSITY_KEY,
  HIDDEN_COLUMNS_KEY,
  readDensitySetting,
  readHiddenColumnsSetting,
  saveDensitySetting,
  saveHiddenColumnsSetting,
  type TableDensity,
} from '../lib/tableSettings';

export interface TableSettings {
  density: TableDensity;
  changeDensity: (value: TableDensity) => void;
  hiddenColumns: Set<string>;
  toggleColumn: (columnId: string) => void;
  showAllColumns: () => void;
}

export interface TableSettingsOptions {
  densityKey?: string;
  hiddenKey?: string;
  columns?: Record<string, string>;
  defaultHidden?: string[];
}

export function useTableSettings(options: TableSettingsOptions = {}): TableSettings {
  const densityKey = options.densityKey ?? DENSITY_KEY;
  const hiddenKey = options.hiddenKey ?? HIDDEN_COLUMNS_KEY;
  const allowedColumns = options.columns ?? COLUMN_LABELS;
  const defaultHidden = options.defaultHidden ?? [];

  const [density, setDensity] = useState<TableDensity>(() => readDensitySetting(densityKey));
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(() =>
    readHiddenColumnsSetting(hiddenKey, allowedColumns, defaultHidden),
  );

  function changeDensity(value: TableDensity) {
    setDensity(value);
    saveDensitySetting(densityKey, value);
  }

  function toggleColumn(columnId: string) {
    setHiddenColumns((previous) => {
      const next = new Set(previous);
      if (next.has(columnId)) next.delete(columnId);
      else next.add(columnId);
      saveHiddenColumnsSetting(hiddenKey, next);
      return next;
    });
  }

  function showAllColumns() {
    setHiddenColumns(new Set());
    clearHiddenColumnsSetting(hiddenKey);
  }

  return { density, changeDensity, hiddenColumns, toggleColumn, showAllColumns };
}
