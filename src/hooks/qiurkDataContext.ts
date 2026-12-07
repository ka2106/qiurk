import { createContext } from 'react';
import type { QiurkIndices } from '../data/indices';
import type { DogovorRow, QiurkMeta, RelatedData } from '../types/qiurk';

export type LoadState = 'loading' | 'ready' | 'error';

export interface QiurkDataValue {
  contracts: DogovorRow[];
  related: RelatedData;
  indices: QiurkIndices;
  meta: QiurkMeta | null;
  contractsState: LoadState;
  relatedState: LoadState;
  error: string | null;
  relatedError: string | null;
  reload: () => void;
}

export const QiurkDataContext = createContext<QiurkDataValue | null>(null);
