import { classifyKs2Status } from '../data/domain.mjs';
import { computeKpiFromSummary, isPricedContract } from '../data/selectors';
import type { SnapshotDataset } from '../data/source';
import type { DogovorRow, Ks2Row, OplataRow, RelatedData, UpdRow } from '../types/qiurk';
import { formatDate, formatMoney, formatNumber, formatPercent } from './format';
import { stripLinks } from './links';
import { statusGroupOf, statusLabel } from './status';

export type MetricFormat = 'number' | 'money' | 'percent';

export interface CompareMetric {
  key: string;
  label: string;
  format: MetricFormat;
  base: number;
  compare: number;
  delta: number;
}

export interface DiffItem {
  key: string;
  title: string;
  detail: string;
  before?: string;
  after?: string;
  idA?: number | null;
  idH?: number | null;
}

export interface DatasetDiff {
  added: DiffItem[];
  removed: DiffItem[];
  changed: DiffItem[];
}

export interface Ks2Transition {
  from: string;
  to: string;
  count: number;
  sum: number;
}

export interface Ks2StatusDelta {
  status: string;
  baseCount: number;
  compareCount: number;
  baseSum: number;
  compareSum: number;
}

export interface Ks2StatusChange {
  key: string;
  from: string;
  to: string;
  title: string;
  detail: string;
  sum: number;
  date: string;
  idA: number;
  idH: number;
}

export interface Ks2ChangesSummary {
  addedCount: number;
  addedSum: number;
  removedCount: number;
  removedSum: number;
  changedCount: number;
  statusChangedCount: number;
  statusChangedSum: number;
}

export interface SnapshotDiffs {
  contracts: DatasetDiff;
  ks2: DatasetDiff;
  upd: DatasetDiff;
  oplaty: DatasetDiff;
}

export interface SnapshotComparison extends SnapshotDiffs {
  metrics: CompareMetric[];
  ks2Transitions: Ks2Transition[];
  ks2StatusChanges: Ks2StatusChange[];
  ks2StatusDeltas: Ks2StatusDelta[];
  ks2Summary: Ks2ChangesSummary;
}

export interface SnapshotDiffSource {
  contracts: readonly DogovorRow[];
  related: RelatedData;
}

function formatMetric(value: number, format: MetricFormat): string {
  if (format === 'money') return formatMoney(value);
  if (format === 'percent') return formatPercent(value);
  return formatNumber(value);
}

export function formatCompareMetric(metric: CompareMetric, value?: number): string {
  return formatMetric(value ?? 0, metric.format);
}

export function formatDelta(metric: CompareMetric): string {
  const value = metric.delta;
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const absolute = Math.abs(value);
  if (metric.format === 'percent') {
    return `${sign}${formatPercent(absolute)}`;
  }
  return `${sign}${formatMetric(absolute, metric.format)}`;
}

export function metricDeltaClass(delta: number, invert = false): string {
  const good = invert ? delta < 0 : delta > 0;
  const bad = invert ? delta > 0 : delta < 0;
  if (good) return 'text-success';
  if (bad) return 'text-danger';
  return 'text-muted';
}

function latestContractRows(contracts: readonly DogovorRow[]): Map<number, DogovorRow> {
  const map = new Map<number, DogovorRow>();
  for (const row of contracts) {
    const existing = map.get(row.idA);
    if (!existing || row.idH > existing.idH) map.set(row.idA, row);
  }
  return map;
}

function contractSignature(row: DogovorRow): string {
  return `${row.cost ?? ''}|${row.paid ?? ''}|${row.statusA}|${row.contract}`;
}

function contractTitle(row: DogovorRow): string {
  return (
    [row.object, row.contractor].filter(Boolean).join(' · ') ||
    'Объект и подрядчик не указаны'
  );
}

function contractDetail(row: DogovorRow): string {
  return (
    [row.work, stripLinks(row.contract).trim()].filter(Boolean).join(' · ') ||
    'Вид работ и реквизиты договора не указаны'
  );
}

function contractSummary(row: DogovorRow): string {
  return `Сумма ${formatMoney(row.cost)} · оплачено ${formatMoney(row.paid)} · ${row.statusA || 'без статуса'}`;
}

function diffContracts(base: SnapshotDiffSource, compare: SnapshotDiffSource): DatasetDiff {
  const before = latestContractRows(base.contracts);
  const after = latestContractRows(compare.contracts);
  const added: DiffItem[] = [];
  const removed: DiffItem[] = [];
  const changed: DiffItem[] = [];

  for (const [idA, row] of after) {
    const previous = before.get(idA);
    if (!previous) {
      added.push({
        key: `contract-${idA}`,
        title: contractTitle(row),
        detail: contractDetail(row),
        after: contractSummary(row),
        idA,
        idH: row.idH,
      });
    } else if (contractSignature(previous) !== contractSignature(row)) {
      changed.push({
        key: `contract-${idA}`,
        title: contractTitle(row),
        detail: contractDetail(row),
        before: contractSummary(previous),
        after: contractSummary(row),
        idA,
        idH: row.idH,
      });
    }
  }
  for (const [idA, row] of before) {
    if (!after.has(idA)) {
      removed.push({
        key: `contract-${idA}`,
        title: contractTitle(row),
        detail: contractDetail(row),
        before: contractSummary(row),
        idA,
        idH: row.idH,
      });
    }
  }
  return { added, removed, changed };
}

function ks2Signature(row: Ks2Row): string {
  return `${row.sumKs ?? ''}|${row.status}`;
}

function ks2Title(row: Ks2Row): string {
  return (
    [
      row.object,
      row.contractor,
      `КС2 № ${row.ksNum || '—'}`,
      formatDate(row.dateKs),
    ]
      .filter(Boolean)
      .join(' · ') || 'КС2 без реквизитов'
  );
}

function ks2Detail(row: Ks2Row): string {
  return (
    [stripLinks(row.contract).trim(), row.work].filter(Boolean).join(' · ') ||
    'Реквизиты договора и работа не указаны'
  );
}

function ks2Summary(row: Ks2Row): string {
  return `Сумма ${formatMoney(row.sumKs)} · ${statusLabel(row.status) || 'без статуса'} · ${formatDate(row.dateKs)}`;
}

function ks2StatusKey(row: Ks2Row): string {
  return statusLabel(row.status) || 'Без статуса';
}

function diffKs2(base: SnapshotDiffSource, compare: SnapshotDiffSource): DatasetDiff {
  const toMap = (rows: readonly Ks2Row[]) =>
    new Map(rows.map((row) => [`${row.idA}|${row.ksNum}|${row.dateKs}`, row] as const));
  const before = toMap(base.related.ks2);
  const after = toMap(compare.related.ks2);
  const added: DiffItem[] = [];
  const removed: DiffItem[] = [];
  const changed: DiffItem[] = [];
  for (const [key, row] of after) {
    const previous = before.get(key);
    if (!previous) {
      added.push({
        key: `ks2-${key}`,
        title: ks2Title(row),
        detail: ks2Detail(row),
        after: ks2Summary(row),
        idA: row.idA,
        idH: row.idH,
      });
    } else if (ks2Signature(previous) !== ks2Signature(row)) {
      changed.push({
        key: `ks2-${key}`,
        title: ks2Title(row),
        detail: ks2Detail(row),
        before: ks2Summary(previous),
        after: ks2Summary(row),
        idA: row.idA,
        idH: row.idH,
      });
    }
  }
  for (const [key, row] of before) {
    if (!after.has(key)) {
      removed.push({
        key: `ks2-${key}`,
        title: ks2Title(row),
        detail: ks2Detail(row),
        before: ks2Summary(row),
        idA: row.idA,
        idH: row.idH,
      });
    }
  }
  return { added, removed, changed };
}

function buildKs2Analytics(
  base: SnapshotDataset,
  compare: SnapshotDataset,
): {
  transitions: Ks2Transition[];
  statusChanges: Ks2StatusChange[];
  statusDeltas: Ks2StatusDelta[];
  summary: Ks2ChangesSummary;
} {
  const toMap = (rows: readonly Ks2Row[]) =>
    new Map(rows.map((row) => [`${row.idA}|${row.ksNum}|${row.dateKs}`, row] as const));
  const before = toMap(base.related.ks2);
  const after = toMap(compare.related.ks2);

  const transitionMap = new Map<string, Ks2Transition>();
  const statusChanges: Ks2StatusChange[] = [];
  let addedCount = 0;
  let addedSum = 0;
  let removedCount = 0;
  let removedSum = 0;
  let changedCount = 0;

  for (const [key, row] of after) {
    const previous = before.get(key);
    if (!previous) {
      addedCount++;
      addedSum += row.sumKs ?? 0;
      continue;
    }
    if (ks2Signature(previous) !== ks2Signature(row)) changedCount++;
    if (ks2StatusKey(previous) !== ks2StatusKey(row)) {
      const from = ks2StatusKey(previous);
      const to = ks2StatusKey(row);
      const transitionKey = `${from}|${to}`;
      const entry = transitionMap.get(transitionKey) ?? { from, to, count: 0, sum: 0 };
      entry.count++;
      entry.sum += row.sumKs ?? 0;
      transitionMap.set(transitionKey, entry);
      statusChanges.push({
        key: `ks2-status-${key}`,
        from,
        to,
        title: ks2Title(row),
        detail: ks2Detail(row),
        sum: row.sumKs ?? 0,
        date: row.dateKs,
        idA: row.idA,
        idH: row.idH,
      });
    }
  }
  for (const [key, row] of before) {
    if (!after.has(key)) {
      removedCount++;
      removedSum += row.sumKs ?? 0;
    }
  }

  const statusMap = new Map<string, Ks2StatusDelta>();
  const ensureStatus = (status: string): Ks2StatusDelta => {
    const existing = statusMap.get(status);
    if (existing) return existing;
    const entry: Ks2StatusDelta = {
      status,
      baseCount: 0,
      compareCount: 0,
      baseSum: 0,
      compareSum: 0,
    };
    statusMap.set(status, entry);
    return entry;
  };
  for (const row of base.related.ks2) {
    const entry = ensureStatus(ks2StatusKey(row));
    entry.baseCount++;
    entry.baseSum += row.sumKs ?? 0;
  }
  for (const row of compare.related.ks2) {
    const entry = ensureStatus(ks2StatusKey(row));
    entry.compareCount++;
    entry.compareSum += row.sumKs ?? 0;
  }

  const transitions = [...transitionMap.values()].sort(
    (a, b) => b.count - a.count || b.sum - a.sum || a.from.localeCompare(b.from, 'ru'),
  );
  statusChanges.sort(
    (a, b) =>
      a.from.localeCompare(b.from, 'ru') ||
      a.to.localeCompare(b.to, 'ru') ||
      b.sum - a.sum ||
      a.title.localeCompare(b.title, 'ru'),
  );
  const statusDeltas = [...statusMap.values()].sort(
    (a, b) =>
      Math.abs(b.compareSum - b.baseSum) - Math.abs(a.compareSum - a.baseSum) ||
      Math.abs(b.compareCount - b.baseCount) - Math.abs(a.compareCount - a.baseCount) ||
      a.status.localeCompare(b.status, 'ru'),
  );

  return {
    transitions,
    statusChanges,
    statusDeltas,
    summary: {
      addedCount,
      addedSum,
      removedCount,
      removedSum,
      changedCount,
      statusChangedCount: transitions.reduce((sum, item) => sum + item.count, 0),
      statusChangedSum: transitions.reduce((sum, item) => sum + item.sum, 0),
    },
  };
}

function updSignature(row: UpdRow): string {
  return `${row.sumUpd ?? ''}`;
}

function updTitle(row: UpdRow): string {
  return (
    [
      row.object,
      row.contractor,
      `УПД № ${row.updNum || '—'}`,
      formatDate(row.dateUpd),
    ]
      .filter(Boolean)
      .join(' · ') || 'УПД без реквизитов'
  );
}

function updDetail(row: UpdRow): string {
  return (
    [stripLinks(row.contract).trim(), row.work].filter(Boolean).join(' · ') ||
    'Реквизиты договора и работа не указаны'
  );
}

function updSummary(row: UpdRow): string {
  return `Сумма ${formatMoney(row.sumUpd)} · ${formatDate(row.dateUpd)}`;
}

function diffUpd(base: SnapshotDiffSource, compare: SnapshotDiffSource): DatasetDiff {
  const toMap = (rows: readonly UpdRow[]) =>
    new Map(rows.map((row) => [`${row.idA}|${row.updNum}|${row.dateUpd}`, row] as const));
  const before = toMap(base.related.upd);
  const after = toMap(compare.related.upd);
  const added: DiffItem[] = [];
  const removed: DiffItem[] = [];
  const changed: DiffItem[] = [];
  for (const [key, row] of after) {
    const previous = before.get(key);
    if (!previous) {
      added.push({
        key: `upd-${key}`,
        title: updTitle(row),
        detail: updDetail(row),
        after: updSummary(row),
        idA: row.idA,
        idH: row.idH,
      });
    } else if (updSignature(previous) !== updSignature(row)) {
      changed.push({
        key: `upd-${key}`,
        title: updTitle(row),
        detail: updDetail(row),
        before: updSummary(previous),
        after: updSummary(row),
        idA: row.idA,
        idH: row.idH,
      });
    }
  }
  for (const [key, row] of before) {
    if (!after.has(key)) {
      removed.push({
        key: `upd-${key}`,
        title: updTitle(row),
        detail: updDetail(row),
        before: updSummary(row),
        idA: row.idA,
        idH: row.idH,
      });
    }
  }
  return { added, removed, changed };
}

function paymentKey(row: OplataRow): string {
  return `${row.idH ?? ''}|${row.idA ?? ''}|${row.date}|${row.amount ?? ''}|${row.purpose}`;
}

function paymentTitle(row: OplataRow, contract: DogovorRow | undefined): string {
  return (
    [
      `Платёж ${formatMoney(row.amount)}`,
      row.object || contract?.object,
      row.contractor || contract?.contractor,
    ]
      .filter(Boolean)
      .join(' · ') || 'Платёж без реквизитов'
  );
}

function paymentDetail(row: OplataRow, contract: DogovorRow | undefined): string {
  return (
    [
      contract ? stripLinks(contract.contract).trim() : '',
      contract?.work,
      row.purpose,
    ]
      .filter(Boolean)
      .join(' · ') || 'Договор, работа и назначение платежа не указаны'
  );
}

function paymentSummary(row: OplataRow): string {
  return `Сумма ${formatMoney(row.amount)} · ${formatDate(row.date)} · ${statusLabel(row.status) || 'без статуса'}`;
}

function diffPayments(base: SnapshotDiffSource, compare: SnapshotDiffSource): DatasetDiff {
  const toMap = (rows: readonly OplataRow[]) =>
    new Map(rows.map((row) => [paymentKey(row), row] as const));
  const before = toMap(base.related.oplaty);
  const after = toMap(compare.related.oplaty);
  const beforeContracts = latestContractRows(base.contracts);
  const afterContracts = latestContractRows(compare.contracts);
  const added: DiffItem[] = [];
  const removed: DiffItem[] = [];
  const changed: DiffItem[] = [];
  for (const [key, row] of after) {
    const previous = before.get(key);
    const contract = row.idA !== null ? afterContracts.get(row.idA) : undefined;
    const targetIdH = row.idH ?? contract?.idH ?? null;
    if (!previous) {
      added.push({
        key: `pay-${key}`,
        title: paymentTitle(row, contract),
        detail: paymentDetail(row, contract),
        after: paymentSummary(row),
        idA: row.idA,
        idH: targetIdH,
      });
    } else if (previous.status !== row.status) {
      changed.push({
        key: `pay-${key}`,
        title: paymentTitle(row, contract),
        detail: paymentDetail(row, contract),
        before: paymentSummary(previous),
        after: paymentSummary(row),
        idA: row.idA,
        idH: targetIdH,
      });
    }
  }
  for (const [key, row] of before) {
    if (!after.has(key)) {
      const contract = row.idA !== null ? beforeContracts.get(row.idA) : undefined;
      removed.push({
        key: `pay-${key}`,
        title: paymentTitle(row, contract),
        detail: paymentDetail(row, contract),
        before: paymentSummary(row),
        idA: row.idA,
        idH: row.idH ?? contract?.idH ?? null,
      });
    }
  }
  return { added, removed, changed };
}

export function buildSnapshotDiffs(
  base: SnapshotDiffSource,
  compare: SnapshotDiffSource,
): SnapshotDiffs {
  return {
    contracts: diffContracts(base, compare),
    ks2: diffKs2(base, compare),
    upd: diffUpd(base, compare),
    oplaty: diffPayments(base, compare),
  };
}

function awaitingKs2Sum(dataset: SnapshotDataset): number {
  const activeIds = new Set<number>();
  for (const row of dataset.contracts) {
    if (isPricedContract(row) && statusGroupOf(row.statusA) === 'active') activeIds.add(row.idA);
  }
  let sum = 0;
  for (const row of dataset.related.ks2) {
    if (row.idA === null || !activeIds.has(row.idA)) continue;
    if (classifyKs2Status(row.status) === 'awaiting') sum += row.sumKs ?? 0;
  }
  return sum;
}

export function buildSnapshotComparison(
  base: SnapshotDataset,
  compare: SnapshotDataset,
): SnapshotComparison {
  const kpiBase = computeKpiFromSummary(base.contracts, base.summary);
  const kpiCompare = computeKpiFromSummary(compare.contracts, compare.summary);
  const paymentSumBase = base.related.oplaty.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const paymentSumCompare = compare.related.oplaty.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const paymentsCountBase =
    base.meta?.counts['oplaty.json'] ?? base.related.oplaty.length;
  const paymentsCountCompare =
    compare.meta?.counts['oplaty.json'] ?? compare.related.oplaty.length;
  const awaitingBase = awaitingKs2Sum(base);
  const awaitingCompare = awaitingKs2Sum(compare);

  const metric = (
    key: string,
    label: string,
    format: MetricFormat,
    before: number,
    after: number,
  ): CompareMetric => ({
    key,
    label,
    format,
    base: before,
    compare: after,
    delta: after - before,
  });

  const metrics: CompareMetric[] = [
    metric('contracts', 'Договоров', 'number', kpiBase.contractedUnique, kpiCompare.contractedUnique),
    metric('cost', 'Сумма договоров', 'money', kpiBase.contractedCost, kpiCompare.contractedCost),
    metric('paid', 'Оплачено', 'money', kpiBase.contractedPaid, kpiCompare.contractedPaid),
    metric('paidShare', 'Оплачено от суммы', 'percent', kpiBase.paidShare, kpiCompare.paidShare),
    metric('closed', 'Закрыто', 'money', kpiBase.closedSum, kpiCompare.closedSum),
    metric('closureShare', 'Закрыто от оплат', 'percent', kpiBase.closureShare, kpiCompare.closureShare),
    metric('remainder', 'Дебиторка', 'money', kpiBase.remainder, kpiCompare.remainder),
    metric('ks2Count', 'КС2, шт.', 'number', kpiBase.ks2Count, kpiCompare.ks2Count),
    metric('ks2Sum', 'Сумма КС2', 'money', kpiBase.ks2Sum, kpiCompare.ks2Sum),
    metric('ks2PaidCount', 'КС2 оплачено, шт.', 'number', kpiBase.ks2PaidCount, kpiCompare.ks2PaidCount),
    metric('ks2PaidSum', 'КС2 оплачено, сумма', 'money', kpiBase.ks2PaidSum, kpiCompare.ks2PaidSum),
    metric('ks2WorkCount', 'КС2 в работе, шт.', 'number', kpiBase.ks2WorkCount, kpiCompare.ks2WorkCount),
    metric('ks2WorkSum', 'КС2 в работе, сумма', 'money', kpiBase.ks2WorkSum, kpiCompare.ks2WorkSum),
    metric('ks2Awaiting', 'Ожидают КС, шт.', 'number', kpiBase.ks2Awaiting, kpiCompare.ks2Awaiting),
    metric('ks2AwaitingSum', 'Ожидают КС, сумма', 'money', awaitingBase, awaitingCompare),
    metric('updCount', 'УПД, шт.', 'number', kpiBase.updCount, kpiCompare.updCount),
    metric('updSum', 'Сумма УПД', 'money', kpiBase.updSum, kpiCompare.updSum),
    metric('paymentsCount', 'Оплат, шт.', 'number', paymentsCountBase, paymentsCountCompare),
    metric('paymentsSum', 'Сумма оплат', 'money', paymentSumBase, paymentSumCompare),
    metric('objects', 'Объектов', 'number', kpiBase.objectCount, kpiCompare.objectCount),
    metric('contractors', 'Подрядчиков', 'number', kpiBase.contractorCount, kpiCompare.contractorCount),
  ];

  const ks2Analytics = buildKs2Analytics(base, compare);
  const diffs = buildSnapshotDiffs(base, compare);

  return {
    metrics,
    ...diffs,
    ks2Transitions: ks2Analytics.transitions,
    ks2StatusChanges: ks2Analytics.statusChanges,
    ks2StatusDeltas: ks2Analytics.statusDeltas,
    ks2Summary: ks2Analytics.summary,
  };
}
