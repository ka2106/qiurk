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

/**
 * Компактные агрегаты по одному `idA` для KPI без загрузки всех связанных строк.
 * Формат массивов фиксирован, чтобы summary.json оставался небольшим:
 * k = [всего, сумма, оплачено, сумма оплаченных, в работе, сумма в работе, ожидаем, расторжение]
 * u = [количество УПД, сумма УПД]
 * g = количество ГО
 * o = [количество оплат, сумма оплат]
 */
export interface ContractAggregate {
  k: [number, number, number, number, number, number, number, number];
  u: [number, number];
  g: number;
  o: [number, number];
}

export interface Ks2StatusAggregate {
  status: string;
  count: number;
  sum: number;
}

export interface QiurkSummary {
  version: 1;
  sourceExportedAt: string;
  counts: Record<string, number>;
  contracts: Record<string, ContractAggregate>;
  ks2Statuses: Ks2StatusAggregate[];
  monthly: Record<string, [number, number]>;
}

export interface RelatedData {
  ks2: Ks2Row[];
  upd: UpdRow[];
  go: GoRow[];
  oplaty: OplataRow[];
}

export type RelatedKey = keyof RelatedData;
