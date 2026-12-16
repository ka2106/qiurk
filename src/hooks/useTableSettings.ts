import { useState } from 'react';
import {
  clearHiddenColumns,
  readDensity,
  readHiddenColumns,
  saveDensity,
  saveHiddenColumns,
  type TableDensity,
} from '../lib/tableSettings';

export interface TableSettings {
  density: TableDensity;
  changeDensity: (value: TableDensity) => void;
  hiddenColumns: Set<string>;
  toggleColumn: (columnId: string) => void;
  showAllColumns: () => void;
}

export function useTableSettings(): TableSettings {
  const [density, setDensity] = useState<TableDensity>(readDensity);
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(readHiddenColumns);

  function changeDensity(value: TableDensity) {
    setDensity(value);
    saveDensity(value);
  }

  function toggleColumn(columnId: string) {
    setHiddenColumns((previous) => {
      const next = new Set(previous);
      if (next.has(columnId)) next.delete(columnId);
      else next.add(columnId);
      saveHiddenColumns(next);
      return next;
    });
  }

  function showAllColumns() {
    setHiddenColumns(new Set());
    clearHiddenColumns();
  }

  return { density, changeDensity, hiddenColumns, toggleColumn, showAllColumns };
}
