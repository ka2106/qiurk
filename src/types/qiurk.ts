/** Строка реестра договоров. Один `idA` может содержать несколько строк (допсоглашения). */
export interface DogovorRow {
  idA: number;
  idH: number;
  object: string;
  work: string;
  contractor: string;
  contract: string;
  date: string;
  cost: number | null;
  report: string;
  statusWork: string;
  statusA: string;
  paid: number | null;
}

export interface Ks2Row {
  idA: number;
  idH: number;
  object: string;
  work: string;
  contractor: string;
  contract: string;
  dateBase: string;
  cost: number | null;
  ksNum: string;
  dateKs: string;
  sumKs: number | null;
  idStatus: string;
  payment: string;
  status: string;
}

export interface UpdRow {
  idA: number;
  idH: number;
  object: string;
  work: string;
  contractor: string;
  contract: string;
  dateBase: string;
  cost: number | null;
  updNum: string;
  dateUpd: string;
  sumUpd: number | null;
}

export interface GoRow {
  idA: number;
  idH: number | null;
  report: string;
  reportA: string;
  statusWork: string;
  dateReport: string;
}

export interface OplataRow {
  idA: number | null;
  idH: number | null;
  date: string;
  amount: number | null;
  purpose: string;
  status: string;
  contractor: string;
  object: string;
}

export interface QiurkMeta {
  exportedAt: string;
  today: string;
  durationMs: number;
  counts: Record<string, number>;
  issues: unknown[];
}

export interface RelatedData {
  ks2: Ks2Row[];
  upd: UpdRow[];
  go: GoRow[];
  oplaty: OplataRow[];
}

export type RelatedKey = keyof RelatedData;
