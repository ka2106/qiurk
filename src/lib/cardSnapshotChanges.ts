import { isPricedContract } from '../data/selectors';
import type { CardDatasetLike } from './cardSnapshotMetrics';
import { excludeCisObjects } from './cis';
import {
  buildSnapshotDiffs,
  type SnapshotDiffSource,
  type SnapshotDiffs,
} from './snapshotCompare';
import { statusGroupOf } from './status';

function pickByIds<T extends { idA: number | null }>(
  rows: readonly T[],
  ids: ReadonlySet<number>,
): T[] {
  return rows.filter((row) => row.idA !== null && ids.has(row.idA));
}

export function buildContractSnapshotChanges(
  base: CardDatasetLike,
  compare: CardDatasetLike,
  idA: number,
): SnapshotDiffs {
  const scope = (dataset: CardDatasetLike): SnapshotDiffSource => ({
    contracts: dataset.contracts.filter((row) => row.idA === idA),
    related: {
      ks2: dataset.related.ks2.filter((row) => row.idA === idA),
      upd: dataset.related.upd.filter((row) => row.idA === idA),
      oplaty: dataset.related.oplaty.filter((row) => row.idA === idA),
    },
  });
  return buildSnapshotDiffs(scope(base), scope(compare));
}

export function buildEntitySnapshotChanges(
  base: CardDatasetLike,
  compare: CardDatasetLike,
  kind: 'contractor' | 'object',
  name: string,
  excludeCis: boolean,
): SnapshotDiffs {
  const scope = (dataset: CardDatasetLike): SnapshotDiffSource => {
    let pool = dataset.contracts.filter(isPricedContract);
    if (excludeCis) pool = excludeCisObjects(pool);
    const contracts = pool.filter(
      (row) =>
        (kind === 'object' ? row.object : row.contractor) === name &&
        statusGroupOf(row.statusA) === 'active',
    );
    const ids = new Set(contracts.map((row) => row.idA));
    return {
      contracts,
      related: {
        ks2: pickByIds(dataset.related.ks2, ids),
        upd: pickByIds(dataset.related.upd, ids),
        oplaty: pickByIds(dataset.related.oplaty, ids),
      },
    };
  };
  return buildSnapshotDiffs(scope(base), scope(compare));
}
