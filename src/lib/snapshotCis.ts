import { buildSummary } from '../data/domain.mjs';
import type { SnapshotDataset } from '../data/source';
import { excludeCisObjects } from './cis';

export function excludeCisFromSnapshotDataset(dataset: SnapshotDataset): SnapshotDataset {
  const contracts = excludeCisObjects(dataset.contracts);
  const ks2 = excludeCisObjects(dataset.related.ks2);
  const upd = excludeCisObjects(dataset.related.upd);
  const oplaty = excludeCisObjects(dataset.related.oplaty);
  const summary = buildSummary({ contracts, ks2, upd, oplaty, meta: dataset.meta });
  const meta = dataset.meta
    ? {
        ...dataset.meta,
        counts: {
          ...dataset.meta.counts,
          'dogovory.json': contracts.length,
          'ks2.json': ks2.length,
          'upd.json': upd.length,
          'oplaty.json': oplaty.length,
        },
      }
    : null;

  return {
    ...dataset,
    contracts,
    related: { ks2, upd, oplaty },
    meta,
    summary,
  };
}
