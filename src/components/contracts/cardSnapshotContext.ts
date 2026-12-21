import { createContext, useContext } from 'react';
import type { DogovorRow, QiurkMeta, QiurkSummary, RelatedData } from '../../types/qiurk';

export interface CardSnapshotDataset {
  date: string;
  contracts: DogovorRow[];
  related: RelatedData;
  summary: QiurkSummary | null;
  meta: QiurkMeta | null;
}

export interface CardSnapshotContextValue {
  dates: string[];
  date: string | null;
  setDate: (date: string) => void;
  compareDate: string | null;
  setCompareDate: (date: string | null) => void;
  loading: boolean;
  error: string | null;
  compareLoading: boolean;
  compareError: string | null;
  activeDataset: CardSnapshotDataset | null;
  compareDataset: CardSnapshotDataset | null;
}

export const CardSnapshotContext = createContext<CardSnapshotContextValue | null>(null);

export function useCardSnapshot(): CardSnapshotContextValue {
  const context = useContext(CardSnapshotContext);
  if (!context) {
    throw new Error('useCardSnapshot должен использоваться внутри CardSnapshotProvider');
  }
  return context;
}
