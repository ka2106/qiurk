import type {
  DogovorRow,
  GoRow,
  Ks2Row,
  OplataRow,
  RelatedData,
  UpdRow,
} from '../types/qiurk';

export interface QiurkIndices {
  dogovory: Map<number, DogovorRow[]>;
  ks2: Map<number, Ks2Row[]>;
  upd: Map<number, UpdRow[]>;
  go: Map<number, GoRow[]>;
  oplaty: Map<number, OplataRow[]>;
}

function groupBy<T>(rows: T[], getId: (row: T) => number | null | undefined): Map<number, T[]> {
  const map = new Map<number, T[]>();

  for (const row of rows) {
    const id = getId(row);
    if (id === null || id === undefined) continue;

    const list = map.get(id);
    if (list) list.push(row);
    else map.set(id, [row]);
  }

  return map;
}

export function buildIndices(contracts: DogovorRow[], related: RelatedData): QiurkIndices {
  return {
    dogovory: groupBy(contracts, (row) => row.idA),
    ks2: groupBy(related.ks2, (row) => row.idA),
    upd: groupBy(related.upd, (row) => row.idA),
    go: groupBy(related.go, (row) => row.idA),
    oplaty: groupBy(related.oplaty, (row) => row.idA),
  };
}
