import { createContext } from 'react';
import type { QiurkIndices } from '../data/indices';
import type { SnapshotInfo } from '../data/source';
import type { DogovorRow, QiurkMeta, QiurkSummary, RelatedData } from '../types/qiurk';

export type LoadState = 'idle' | 'loading' | 'ready' | 'error';

export interface QiurkDataValue {
  contracts: DogovorRow[];
  related: RelatedData;
  indices: QiurkIndices;
  meta: QiurkMeta | null;
  summary: QiurkSummary | null;
  contractsState: LoadState;
  summaryState: LoadState;
  relatedState: LoadState;
  error: string | null;
  summaryError: string | null;
  relatedError: string | null;
  excludeCis: boolean;
  toggleExcludeCis: () => void;
  snapshots: SnapshotInfo[];
  selectedDate: string | null;
  selectDate: (date: string) => void;
  reload: () => void;
  ensureRelated: () => Promise<void>;
}

export const QiurkDataContext = createContext<QiurkDataValue | null>(null);
