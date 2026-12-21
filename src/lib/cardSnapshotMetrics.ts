import { computeKpiFromSummary, EMPTY_KPI, isPricedContract } from '../data/selectors';
import type { DogovorRow, QiurkSummary, RelatedData } from '../types/qiurk';
import { excludeCisObjects } from './cis';
import { statusGroupOf } from './status';

export type CardMetricFormat = 'number' | 'money';

export interface CardMetric {
  key: string;
  label: string;
  value: number;
  format: CardMetricFormat;
}

export interface CardDatasetLike {
  contracts: readonly DogovorRow[];
  related: RelatedData;
  summary: QiurkSummary | null;
}

function sumOf<T>(rows: readonly T[], getValue: (row: T) => number | null | undefined): number {
  return rows.reduce((sum, row) => sum + (getValue(row) ?? 0), 0);
}

export function buildEntityCardMetrics(
  dataset: CardDatasetLike,
  kind: 'contractor' | 'object',
  name: string,
  excludeCis: boolean,
): CardMetric[] {
  let pool = dataset.contracts.filter(isPricedContract);
  if (excludeCis) pool = excludeCisObjects(pool);
  const baseRows = pool.filter(
    (row) =>
      (kind === 'object' ? row.object : row.contractor) === name &&
      statusGroupOf(row.statusA) === 'active',
  );
  const summary = dataset.summary ?? ({ contracts: {} } as QiurkSummary);
  const kpi = dataset.summary ? computeKpiFromSummary(baseRows, summary) : EMPTY_KPI;
  const activeIds = new Set(baseRows.map((row) => row.idA));
  const payments = dataset.related.oplaty.filter(
    (row) => row.idA !== null && activeIds.has(row.idA),
  );
  const paymentSum = sumOf(payments, (row) => row.amount);

  return [
    { key: 'contracts', label: 'Договоров, шт.', value: kpi.contractedUnique, format: 'number' },
    { key: 'cost', label: 'Сумма договоров', value: kpi.contractedCost, format: 'money' },
    { key: 'paid', label: 'Оплачено', value: kpi.contractedPaid, format: 'money' },
    { key: 'closed', label: 'Закрыто', value: kpi.closedSum, format: 'money' },
    { key: 'remainder', label: 'К закрытию', value: kpi.remainder, format: 'money' },
    { key: 'payments', label: 'Платежей, шт.', value: payments.length, format: 'number' },
    { key: 'paymentSum', label: 'Сумма платежей', value: paymentSum, format: 'money' },
    { key: 'ks2', label: 'КС2, шт.', value: kpi.ks2Count, format: 'number' },
    { key: 'ks2Sum', label: 'Сумма КС2', value: kpi.ks2Sum, format: 'money' },
  ];
}

export function buildContractCardMetrics(
  dataset: CardDatasetLike,
  idA: number,
  idH: number | null,
): CardMetric[] {
  const rows = dataset.contracts
    .filter((row) => row.idA === idA)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const current = rows.find((row) => row.idH === idH) ?? rows[0];
  const ks2 = dataset.related.ks2.filter((row) => row.idA === idA);
  const upd = dataset.related.upd.filter((row) => row.idA === idA);
  const oplaty = dataset.related.oplaty.filter((row) => row.idA === idA);
  const ks2Sum = sumOf(ks2, (row) => row.sumKs);
  const updSum = sumOf(upd, (row) => row.sumUpd);
  const closed = ks2Sum + updSum;
  const cost = current?.cost ?? 0;
  const paid = current?.paid ?? 0;

  return [
    { key: 'cost', label: 'Стоимость договора', value: cost, format: 'money' },
    { key: 'paid', label: 'Оплачено', value: paid, format: 'money' },
    { key: 'closed', label: 'Закрыто', value: closed, format: 'money' },
    { key: 'toClose', label: 'К закрытию', value: paid - closed, format: 'money' },
    { key: 'ks2', label: 'КС2, шт.', value: ks2.length, format: 'number' },
    { key: 'ks2Sum', label: 'Сумма КС2', value: ks2Sum, format: 'money' },
    { key: 'upd', label: 'УПД, шт.', value: upd.length, format: 'number' },
    { key: 'updSum', label: 'Сумма УПД', value: updSum, format: 'money' },
    { key: 'payments', label: 'Платежей, шт.', value: oplaty.length, format: 'number' },
  ];
}
