import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  FileText,
  MapPin,
  PieChart,
  Wallet,
} from 'lucide-react';
import { computeKpiFromSummary, EMPTY_KPI, isPricedContract } from '../../data/selectors';
import { useQiurkData } from '../../hooks/useQiurkData';
import { loadCardUi, saveCardUi } from '../../lib/cardUi';
import { buildEntityCardMetrics } from '../../lib/cardSnapshotMetrics';
import { buildEntitySnapshotChanges } from '../../lib/cardSnapshotChanges';
import {
  CardSnapshotComparison,
  CardSnapshotProvider,
  CardSnapshotToolbar,
} from './CardSnapshotScope';
import { useCardSnapshot } from './cardSnapshotContext';
import { excludeCisObjects } from '../../lib/cis';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatNumber, formatPercent } from '../../lib/format';
import { extractLinks, stripLinks } from '../../lib/links';
import { defaultExportName, type ExportSheet } from '../../lib/excel';
import type { ExportMeta, ExportStat } from '../../lib/exportShared';
import { buildClosingTiles, buildPaymentSummaryStats, type SectionStat } from '../../lib/sectionStats';
import { sortByState, useSortState, type SortState } from '../../lib/sort';
import { statusGroupOf, statusLabel, statusTone } from '../../lib/status';
import type { DogovorRow, OplataRow } from '../../types/qiurk';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { CollapsibleStatsSection } from '../ui/CollapsibleStatsSection';
import { Drawer } from '../ui/Drawer';
import { ExportActions } from '../ui/ExportActions';
import { ErrorNotice } from '../ui/Feedback';
import { MoneyTile } from '../ui/MoneyTile';
import { ProgressTiles } from '../ui/ProgressTiles';
import { SortableTh } from '../ui/SortableTh';
import { Tooltip } from '../ui/Tooltip';

const thClass =
  'whitespace-nowrap border-b border-line bg-surface-2/80 px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.07em] text-muted';
const thClassWrap =
  'whitespace-normal border-b border-line bg-surface-2/80 px-2 py-2 text-left align-bottom text-[10px] font-semibold uppercase leading-tight tracking-[0.07em] text-muted';
const tdClass =
  'overflow-hidden border-b border-line/60 px-2 py-2 align-middle text-[12px] text-ink-soft';

interface ContractLine {
  idA: number;
  idH: number;
  work: string;
  contract: string;
  contractUrl: string;
  date: string;
  object: string;
  contractor: string;
  cost: number;
  paid: number;
  closed: number;
  toClose: number;
  paidShare: number;
  closureShare: number;
}

interface BreakdownLine {
  name: string;
  contracts: number;
  cost: number;
  paid: number;
  closed: number;
  toClose: number;
  paidShare: number;
  closureShare: number;
}

interface ClosingDoc {
  key: string;
  idA: number;
  contract: string;
  work: string;
  contractor: string;
  object: string;
  contractDate: string;
  kind: 'КС2' | 'УПД';
  number: string;
  date: string;
  amount: number | null;
  status: string;
  link: string;
}

function sumOf<T>(rows: T[], getValue: (row: T) => number | null): number {
  return rows.reduce((sum, row) => sum + (getValue(row) ?? 0), 0);
}

type ContractSortKey =
  | 'work'
  | 'counterparty'
  | 'date'
  | 'cost'
  | 'paid'
  | 'closed'
  | 'toClose';

function ContractLinesTable({
  lines,
  showCounterparty,
  counterpartyLabel,
  sort,
  onSort,
  onOpenContract,
  onOpenEntity,
  kind,
  stickyHeader = false,
  minWidthClass,
}: {
  lines: ContractLine[];
  showCounterparty: boolean;
  counterpartyLabel: string;
  sort: SortState<ContractSortKey>;
  onSort: (key: ContractSortKey) => void;
  onOpenContract: (idA: number, idH: number) => void;
  onOpenEntity?: (name: string) => void;
  kind: 'contractor' | 'object';
  stickyHeader?: boolean;
  minWidthClass?: string;
}) {
  const headerClass = cn(thClass, stickyHeader && 'sticky top-0 z-10 bg-surface-2');
  return (
    <table className={cn('w-full table-fixed border-separate border-spacing-0 text-[12px]', minWidthClass)}>
      <colgroup>
        {showCounterparty ? (
          <>
            <col style={{ width: '20%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '4%' }} />
          </>
        ) : (
          <>
            <col style={{ width: '24%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '4%' }} />
          </>
        )}
      </colgroup>
      <thead>
        <tr>
          <SortableTh
            label="Вид работ"
            sortKey="work"
            sort={sort}
            onSort={onSort}
            className={headerClass}
          />
          {showCounterparty ? (
            <SortableTh
              label={counterpartyLabel}
              sortKey="counterparty"
              sort={sort}
              onSort={onSort}
              className={headerClass}
            />
          ) : null}
          <SortableTh label="Дата" sortKey="date" sort={sort} onSort={onSort} className={headerClass} />
          <SortableTh label="Сумма" sortKey="cost" sort={sort} onSort={onSort} className={headerClass} alignRight />
          <SortableTh label="Оплачено" sortKey="paid" sort={sort} onSort={onSort} className={headerClass} alignRight />
          <SortableTh label="Закрыто" sortKey="closed" sort={sort} onSort={onSort} className={headerClass} alignRight />
          <SortableTh label="Дебиторка" sortKey="toClose" sort={sort} onSort={onSort} className={headerClass} alignRight />
          <th className={headerClass} />
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr
            key={line.idA}
            tabIndex={0}
            className="cursor-pointer outline-none transition-colors hover:bg-accent-soft/45 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40"
            onClick={() => onOpenContract(line.idA, line.idH)}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onOpenContract(line.idA, line.idH);
              }
            }}
          >
            <td className={tdClass}>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenContract(line.idA, line.idH);
                }}
                className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-accent"
              >
                {line.work}
              </button>
              <span className="block w-full truncate text-[10px] leading-tight text-muted">
                {line.contract}
              </span>
            </td>
            {showCounterparty ? (
              <td className={tdClass}>
                {onOpenEntity ? (
                  <Tooltip
                    content={`Открыть карточку: ${kind === 'contractor' ? line.object : line.contractor}`}
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenEntity(kind === 'contractor' ? line.object : line.contractor);
                      }}
                      className="block w-full truncate text-left text-ink-soft transition-colors hover:text-accent hover:underline"
                    >
                      {kind === 'contractor' ? line.object : line.contractor}
                    </button>
                  </Tooltip>
                ) : (
                  <div className="w-full truncate">
                    {kind === 'contractor' ? line.object : line.contractor}
                  </div>
                )}
              </td>
            ) : null}
            <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
              {line.date ? formatDate(line.date) : '—'}
            </td>
            <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
              {formatMoney(line.cost)}
            </td>
            <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
              {formatMoney(line.paid)}
            </td>
            <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
              {formatMoney(line.closed)}
            </td>
            <td
              className={cn(
                tdClass,
                'whitespace-nowrap text-right tabular-nums',
                line.toClose < 0 && 'font-medium text-danger',
              )}
            >
              {formatMoney(line.toClose)}
            </td>
            <td className={tdClass}>
              <Tooltip content="Открыть карточку договора">
                <button
                  type="button"
                  aria-label={`Открыть договор ${line.contract}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenContract(line.idA, line.idH);
                  }}
                  className="grid size-6 place-items-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                >
                  <ChevronRight size={14} />
                </button>
              </Tooltip>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface EntityDrawerProps {
  kind: 'contractor' | 'object';
  name: string | null;
  onClose: () => void;
  onBack?: () => void;
  onOpenContract: (idA: number, idH: number) => void;
  onOpenEntity?: (name: string) => void;
  onOpenContracts: (kind: 'contractor' | 'object', name: string) => void;
  onOpenClosings: (kind: 'contractor' | 'object', name: string) => void;
}

export function EntityDrawer(props: EntityDrawerProps) {
  return (
    <CardSnapshotProvider>
      <EntityDrawerContent {...props} />
    </CardSnapshotProvider>
  );
}

function EntityDrawerContent({
  kind,
  name,
  onClose,
  onBack,
  onOpenContract,
  onOpenEntity,
  onOpenContracts,
  onOpenClosings,
}: EntityDrawerProps) {
  const {
    contracts,
    summary,
    meta,
    related,
    relatedState,
    relatedError,
    ensureRelated,
    excludeCis,
  } = useQiurkData();
  const cardSnapshot = useCardSnapshot();

  const contractsSort = useSortState<ContractSortKey>('cost', true);
  const breakdownSort = useSortState<
    'name' | 'contracts' | 'cost' | 'paid' | 'closed' | 'toClose'
  >('cost', true);
  const paymentsSort = useSortState<'date' | 'contract' | 'amount' | 'purpose' | 'status'>(
    'date',
    true,
  );
  const closingsSort = useSortState<
    'contract' | 'kind' | 'number' | 'date' | 'contractDate' | 'amount' | 'status'
  >('date', true);
  const paymentGroupsSort = useSortState<'name' | 'count' | 'sum'>('sum', true);
  const paymentContractsSort = useSortState<'work' | 'contract' | 'count' | 'sum'>('sum', true);
  const paymentRowsSort = useSortState<'date' | 'amount' | 'purpose'>('date', true);
  const closingGroupsSort = useSortState<'name' | 'count' | 'sum'>('sum', true);
  const closingContractsSort = useSortState<
    'work' | 'contract' | 'contractDate' | 'count' | 'sum'
  >('sum', true);
  const closingDocsSort = useSortState<'kind' | 'number' | 'date' | 'amount' | 'status'>(
    'date',
    true,
  );
  const uiKey = `entity:${kind}:${name ?? ''}`;
  const [contractsView, setContractsView] = useState<'grouped' | 'all'>(() =>
    loadCardUi<'grouped' | 'all'>(`${uiKey}:contractsView`, 'grouped'),
  );
  const [paymentsView, setPaymentsView] = useState<'grouped' | 'all'>('grouped');
  const [closingsView, setClosingsView] = useState<'grouped' | 'all'>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set(loadCardUi<string[]>(`${uiKey}:expandedGroups`, [])),
  );
  const [closingKinds, setClosingKinds] = useState<Set<'КС2' | 'УПД'>>(
    new Set(['КС2', 'УПД']),
  );

  useEffect(() => {
    saveCardUi(`${uiKey}:contractsView`, contractsView);
  }, [uiKey, contractsView]);

  useEffect(() => {
    saveCardUi(`${uiKey}:expandedGroups`, [...expandedGroups]);
  }, [uiKey, expandedGroups]);

  function toggleGroup(groupName: string) {
    setExpandedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(groupName)) next.delete(groupName);
      else next.add(groupName);
      return next;
    });
  }

  function toggleClosingKind(kindValue: 'КС2' | 'УПД') {
    setClosingKinds((previous) => {
      const next = new Set(previous);
      if (next.has(kindValue)) next.delete(kindValue);
      else next.add(kindValue);
      return next;
    });
  }

  useEffect(() => {
    if (name) void ensureRelated();
  }, [name, ensureRelated]);

  const baseRows = useMemo<DogovorRow[]>(() => {
    if (!name) return [];
    let pool = contracts.filter(isPricedContract);
    if (excludeCis) pool = excludeCisObjects(pool);
    return pool.filter(
      (row) =>
        (kind === 'object' ? row.object : row.contractor) === name &&
        statusGroupOf(row.statusA) === 'active',
    );
  }, [contracts, excludeCis, kind, name]);

  const contractLines = useMemo<ContractLine[]>(() => {
    const groups = new Map<number, DogovorRow[]>();
    for (const row of baseRows) {
      const list = groups.get(row.idA) ?? [];
      list.push(row);
      groups.set(row.idA, list);
    }

    const lines: ContractLine[] = [];
    for (const [idA, rows] of groups) {
      const sorted = [...rows].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      const latest = sorted[sorted.length - 1] ?? rows[0];
      const cost = rows.reduce((sum, row) => sum + (row.cost ?? 0), 0);
      const paid = rows.reduce((sum, row) => sum + (row.paid ?? 0), 0);
      const aggregate = summary?.contracts[String(idA)];
      const closed = aggregate ? (aggregate.k?.[1] ?? 0) + (aggregate.u?.[1] ?? 0) : 0;

      lines.push({
        idA,
        idH: latest.idH,
        work: latest.work || '—',
        contract: stripLinks(latest.contract) || latest.contract || '—',
        contractUrl:
          latest.contractUrl ||
          rows.map((row) => row.contractUrl || extractLinks(row.contract)[0]).find(Boolean) ||
          '',
        date: latest.date || '',
        object: latest.object || 'Объект не указан',
        contractor: latest.contractor || 'Подрядчик не указан',
        cost,
        paid,
        closed,
        toClose: paid - closed,
        paidShare: cost > 0 ? (paid / cost) * 100 : 0,
        closureShare: paid > 0 ? (closed / paid) * 100 : 0,
      });
    }

    return lines.sort((a, b) => b.cost - a.cost || a.contract.localeCompare(b.contract, 'ru'));
  }, [baseRows, summary]);

  const breakdownLines = useMemo<BreakdownLine[]>(() => {
    const map = new Map<
      string,
      { name: string; contracts: number; cost: number; paid: number; closed: number }
    >();

    for (const line of contractLines) {
      const key = (kind === 'contractor' ? line.object : line.contractor) || 'Не указано';
      const group = map.get(key) ?? { name: key, contracts: 0, cost: 0, paid: 0, closed: 0 };
      group.contracts++;
      group.cost += line.cost;
      group.paid += line.paid;
      group.closed += line.closed;
      map.set(key, group);
    }

    return [...map.values()]
      .map((group) => ({
        ...group,
        toClose: group.paid - group.closed,
        paidShare: group.cost > 0 ? (group.paid / group.cost) * 100 : 0,
        closureShare: group.paid > 0 ? (group.closed / group.paid) * 100 : 0,
      }))
      .sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name, 'ru'));
  }, [contractLines, kind]);

  const activeIds = useMemo(() => new Set(contractLines.map((line) => line.idA)), [contractLines]);
  const contractByIdA = useMemo(
    () => new Map(contractLines.map((line) => [line.idA, line])),
    [contractLines],
  );

  const payments = useMemo<OplataRow[]>(() => {
    if (relatedState !== 'ready' || !name) return [];
    return related.oplaty
      .filter((row) => row.idA !== null && activeIds.has(row.idA))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [related.oplaty, relatedState, activeIds, name]);

  const closings = useMemo<ClosingDoc[]>(() => {
    if (relatedState !== 'ready') return [];
    const docs: ClosingDoc[] = [];

    for (const row of related.ks2) {
      if (!activeIds.has(row.idA)) continue;
      const contractLine = contractByIdA.get(row.idA);
      docs.push({
        key: `ks2-${row.idH}-${row.ksNum}-${row.dateKs}`,
        idA: row.idA,
        contract: contractLine?.contract ?? `idA ${row.idA}`,
        work: contractLine?.work ?? row.work ?? '',
        contractor: contractLine?.contractor ?? row.contractor ?? '',
        object: contractLine?.object ?? row.object ?? '',
        contractDate: contractLine?.date ?? row.dateBase ?? '',
        kind: 'КС2',
        number: row.ksNum,
        date: row.dateKs,
        amount: row.sumKs,
        status: row.status,
        link: row.linkUrl || extractLinks(row.payment)[0] || '',
      });
    }

    for (const row of related.upd) {
      if (!activeIds.has(row.idA)) continue;
      const contractLine = contractByIdA.get(row.idA);
      docs.push({
        key: `upd-${row.idH}-${row.updNum}-${row.dateUpd}`,
        idA: row.idA,
        contract: contractLine?.contract ?? `idA ${row.idA}`,
        work: contractLine?.work ?? row.work ?? '',
        contractor: contractLine?.contractor ?? row.contractor ?? '',
        object: contractLine?.object ?? row.object ?? '',
        contractDate: contractLine?.date ?? row.dateBase ?? '',
        kind: 'УПД',
        number: row.updNum,
        date: row.dateUpd,
        amount: row.sumUpd,
        status: '',
        link:
          row.linkUrl ||
          extractLinks(row.payment)[0] ||
          extractLinks(row.contract)[0] ||
          contractLine?.contractUrl ||
          '',
      });
    }

    return docs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [related.ks2, related.upd, relatedState, activeIds, contractByIdA]);

  const kpi = useMemo(
    () => (summary ? computeKpiFromSummary(baseRows, summary) : EMPTY_KPI),
    [baseRows, summary],
  );

  const snapshotComparison = useMemo(() => {
    if (!name || !cardSnapshot.compareDate || !cardSnapshot.activeDataset || !cardSnapshot.compareDataset) {
      return null;
    }
    const active = cardSnapshot.activeDataset;
    const other = cardSnapshot.compareDataset;
    const [baseDataset, compareDataset] =
      active.date <= other.date ? [active, other] : [other, active];
    return {
      base: buildEntityCardMetrics(baseDataset, kind, name, excludeCis),
      compare: buildEntityCardMetrics(compareDataset, kind, name, excludeCis),
      baseDate: baseDataset.date,
      compareDate: compareDataset.date,
      changes: buildEntitySnapshotChanges(baseDataset, compareDataset, kind, name, excludeCis),
    };
  }, [
    name,
    kind,
    excludeCis,
    cardSnapshot.compareDate,
    cardSnapshot.activeDataset,
    cardSnapshot.compareDataset,
  ]);

  if (!name) return null;

  const relatedLoading = relatedState === 'loading' || relatedState === 'idle';

  const contractCost = sumOf(contractLines, (line) => line.cost);
  const contractPaid = sumOf(contractLines, (line) => line.paid);
  const contractClosed = sumOf(contractLines, (line) => line.closed);
  const contractToClose = sumOf(contractLines, (line) => line.toClose);
  const paymentSum = sumOf(payments, (row) => row.amount);
  const ks2Docs = closings.filter((doc) => doc.kind === 'КС2');
  const updDocs = closings.filter((doc) => doc.kind === 'УПД');
  const ks2DocsSum = sumOf(ks2Docs, (doc) => doc.amount);
  const updDocsSum = sumOf(updDocs, (doc) => doc.amount);
  const closingsSum = ks2DocsSum + updDocsSum;

  const sortedContractLines = sortByState(contractLines, contractsSort.sort, (line, key) => {
    if (key === 'work') return line.work;
    if (key === 'counterparty') return kind === 'contractor' ? line.object : line.contractor;
    if (key === 'date') return line.date;
    return line[key];
  });
  const sortedBreakdownLines = sortByState(breakdownLines, breakdownSort.sort, (line, key) => {
    if (key === 'name') return line.name;
    return line[key];
  });
  const sortedPayments = sortByState(payments, paymentsSort.sort, (row, key) => {
    if (key === 'date') return row.date;
    if (key === 'contract') {
      return row.idA !== null
        ? contractByIdA.get(row.idA)?.contract ?? String(row.idA)
        : kind === 'object'
          ? row.object
          : row.contractor;
    }
    if (key === 'amount') return row.amount;
    if (key === 'purpose') return row.purpose;
    return row.status;
  });
  const sortedClosings = sortByState(closings, closingsSort.sort, (doc, key) => {
    if (key === 'amount') return doc.amount;
    if (key === 'number') return doc.number;
    if (key === 'kind') return doc.kind;
    if (key === 'contract') return doc.contract;
    if (key === 'date') return doc.date;
    if (key === 'contractDate') return doc.contractDate;
    return doc.status;
  });
  const displayedClosings = sortedClosings.filter((doc) => closingKinds.has(doc.kind));

  const counterpartyLabel = kind === 'object' ? 'Подрядчик' : 'Объект';

  const paymentGroups = (() => {
    const counterparties = new Map<
      string,
      {
        key: string;
        name: string;
        contracts: Map<
          string,
          { key: string; work: string; contract: string; rows: OplataRow[]; sum: number }
        >;
        count: number;
        sum: number;
      }
    >();
    for (const row of sortedPayments) {
      const line = row.idA !== null ? contractByIdA.get(row.idA) : undefined;
      const counterpartyName =
        ((kind === 'object' ? row.contractor || line?.contractor : row.object || line?.object) ||
          `Без ${counterpartyLabel.toLowerCase()}`).trim();
      const counterpartyKey = `cp:${counterpartyName}`;
      const contractKey = row.idA !== null ? `idA:${row.idA}` : `free:${row.purpose || row.date}`;
      const contractName =
        row.idA !== null
          ? (line?.contract ?? `idA ${row.idA}`)
          : 'Без договора';
      const workName = row.idA !== null ? (line?.work ?? '') : 'Без договора';

      const counterparty =
        counterparties.get(counterpartyKey) ?? {
          key: counterpartyKey,
          name: counterpartyName,
          contracts: new Map(),
          count: 0,
          sum: 0,
        };
      const contract =
        counterparty.contracts.get(contractKey) ?? {
          key: contractKey,
          work: workName,
          contract: contractName,
          rows: [],
          sum: 0,
        };
      contract.rows.push(row);
      contract.sum += row.amount ?? 0;
      counterparty.contracts.set(contractKey, contract);
      counterparty.count++;
      counterparty.sum += row.amount ?? 0;
      counterparties.set(counterpartyKey, counterparty);
    }
    return [...counterparties.values()].map((group) => ({
      ...group,
      contractGroups: [...group.contracts.values()],
    }));
  })();

  const closingGroups = (() => {
    const counterparties = new Map<
      string,
      {
        key: string;
        name: string;
        contracts: Map<
          string,
          {
            key: string;
            work: string;
            contract: string;
            contractDate: string;
            docs: ClosingDoc[];
            sum: number;
          }
        >;
        count: number;
        sum: number;
      }
    >();
    for (const doc of displayedClosings) {
      const counterpartyName =
        ((kind === 'object' ? doc.contractor : doc.object) ||
          `Без ${counterpartyLabel.toLowerCase()}`).trim();
      const counterpartyKey = `cp:${counterpartyName}`;
      const contractKey = `idA:${doc.idA}`;
      const counterparty =
        counterparties.get(counterpartyKey) ?? {
          key: counterpartyKey,
          name: counterpartyName,
          contracts: new Map(),
          count: 0,
          sum: 0,
        };
      const contract =
        counterparty.contracts.get(contractKey) ?? {
          key: contractKey,
          work: doc.work,
          contract: doc.contract,
          contractDate: doc.contractDate,
          docs: [],
          sum: 0,
        };
      contract.docs.push(doc);
      contract.sum += doc.amount ?? 0;
      counterparty.contracts.set(contractKey, contract);
      counterparty.count++;
      counterparty.sum += doc.amount ?? 0;
      counterparties.set(counterpartyKey, counterparty);
    }
    return [...counterparties.values()].map((group) => ({
      ...group,
      contractGroups: [...group.contracts.values()],
    }));
  })();

  const sortedPaymentGroups = sortByState(paymentGroups, paymentGroupsSort.sort, (group, key) => {
    if (key === 'name') return group.name;
    if (key === 'count') return group.count;
    return group.sum;
  });

  const sortedClosingGroups = sortByState(closingGroups, closingGroupsSort.sort, (group, key) => {
    if (key === 'name') return group.name;
    if (key === 'count') return group.count;
    return group.sum;
  });

  const counterpartyCountLabel = kind === 'object' ? 'Подрядчиков' : 'Объектов';
  const groupByLabel = kind === 'object' ? 'По подрядчикам' : 'По объектам';
  const CounterpartyIcon = kind === 'object' ? Building2 : MapPin;

  const contractStats: SectionStat[] = [
    { label: 'Договоров', value: formatNumber(contractLines.length) },
    { label: 'Сумма', value: formatMoney(contractCost) },
    { label: counterpartyCountLabel, value: formatNumber(breakdownLines.length) },
  ];

  const paymentStats = buildPaymentSummaryStats(payments, paymentSum, contractCost);
  const paymentColumns = 4;
  const paymentTiles: ExportStat[] = [
    { label: 'Оплачено', value: formatMoney(kpi.contractedPaid) },
    {
      label: 'Оплачено от суммы договоров',
      value: formatPercent(kpi.paidShare),
      hint: `${formatMoney(kpi.contractedPaid)} из ${formatMoney(kpi.contractedCost)}`,
    },
    { label: 'Платежей, шт.', value: formatNumber(payments.length) },
    ...paymentStats
      .filter((stat) => stat.label !== 'Платежи')
      .map((stat) => ({ label: stat.label, value: stat.value, hint: stat.hint })),
  ];

  const closureStats: SectionStat[] = [
    {
      label: 'Сумма',
      value: formatMoney(closingsSum),
      hint: `${formatNumber(closings.length)} шт.`,
    },
    { label: 'КС2', value: formatMoney(ks2DocsSum), hint: `${formatNumber(ks2Docs.length)} шт.` },
    { label: 'УПД', value: formatMoney(updDocsSum), hint: `${formatNumber(updDocs.length)} шт.` },
    { label: 'Дебиторка', value: formatMoney(kpi.remainder) },
  ];

  const exportMeta = (): ExportMeta => ({
    title: name ?? '',
    sourceDate: meta?.exportedAt,
    note: excludeCis ? 'Города CIS исключены из выгрузки' : undefined,
  });

  const exportSheets = (): ExportSheet[] => {
    const ks2ExportDocs = sortedClosings.filter((doc) => doc.kind === 'КС2');
    const updExportDocs = sortedClosings.filter((doc) => doc.kind === 'УПД');
    const mainTiles: ExportStat[] = [
      {
        group: 'Договоры',
        label: 'Договоров, шт.',
        value: formatNumber(kpi.contractedUnique),
      },
      {
        group: 'Договоры',
        label: 'Сумма договоров',
        value: formatMoney(kpi.contractedCost),
      },
      {
        group: 'Договоры',
        label: `${counterpartyCountLabel}, шт.`,
        value: formatNumber(breakdownLines.length),
      },
      ...paymentTiles.map((tile) => ({ ...tile, group: 'Оплаты' })),
      {
        group: 'Закрытия',
        label: 'Закрыто',
        value: formatMoney(kpi.closedSum),
      },
      {
        group: 'Закрытия',
        label: 'Закрыто от оплат',
        value: formatPercent(kpi.closureShare),
        hint: `${formatMoney(kpi.closedSum)} из ${formatMoney(kpi.contractedPaid)}`,
      },
      {
        group: 'Закрытия',
        label: 'Дебиторка',
        value: formatMoney(kpi.remainder),
      },
      {
        group: 'Закрытия',
        label: 'Сумма УПД',
        value: formatMoney(updDocsSum),
        hint: `${formatNumber(updDocs.length)} шт.`,
      },
      {
        group: 'Закрытия',
        label: 'Документов, шт.',
        value: formatNumber(closings.length),
      },
      ...buildClosingTiles(
        ks2ExportDocs.map((doc) => ({ status: doc.status, amount: doc.amount })),
        'КС2',
      ).map((tile) => ({ ...tile, group: 'КС2 по статусам' })),
    ];
    const closeBaseColumns = [
      { header: 'Договор' },
      { header: 'Дата договора', format: 'date' as const },
      { header: 'Вид работ' },
      { header: counterpartyLabel },
      { header: 'Номер' },
      { header: 'Дата', format: 'date' as const },
      { header: 'Сумма', format: 'money' as const },
    ];
    const counterpartyOf = (doc: ClosingDoc) =>
      kind === 'object' ? doc.contractor : doc.object;
    return [
      {
        name: 'Статистика',
        columns: [],
        rows: [],
        tiles: mainTiles,
        defaultSelected: true,
      },
      {
        name: 'Договоры',
        countLabel: 'Договоров',
        defaultSelected: true,
        stats: [
          { label: 'Договоров, шт.', value: formatNumber(contractLines.length) },
          {
            label: `${counterpartyCountLabel}, шт.`,
            value: formatNumber(breakdownLines.length),
          },
          { label: 'Сумма договоров', value: formatMoney(contractCost) },
          { label: 'Оплачено', value: formatMoney(contractPaid) },
          { label: 'Закрыто', value: formatMoney(contractClosed) },
          { label: 'Дебиторка', value: formatMoney(contractToClose) },
        ],
        columns: [
          { header: 'Вид работ' },
          { header: 'Договор' },
          { header: counterpartyLabel },
          { header: 'Дата', format: 'date' },
          { header: 'Сумма', format: 'money' },
          { header: 'Оплачено', format: 'money' },
          { header: 'Закрыто', format: 'money' },
          { header: 'Дебиторка', format: 'money' },
        ],
        rows: sortedContractLines.map((line) => [
          line.work,
          { text: line.contract, url: line.contractUrl || undefined },
          kind === 'object' ? line.contractor : line.object,
          line.date,
          line.cost,
          line.paid,
          line.closed,
          line.toClose,
        ]),
      },
      {
        name: 'Оплаты',
        countLabel: 'Оплат',
        defaultSelected: true,
        stats: paymentTiles,
        columns: [
          { header: 'Дата', format: 'date' },
          { header: 'Договор' },
          { header: 'Сумма', format: 'money' },
          { header: 'Назначение' },
        ],
        rows: sortedPayments.map((row) => [
          row.date,
          row.idA !== null ? (contractByIdA.get(row.idA)?.contract ?? String(row.idA)) : '—',
          row.amount,
          row.purpose,
        ]),
      },
      {
        name: 'КС2',
        countLabel: 'КС2',
        defaultSelected: true,
        stats: buildClosingTiles(
          ks2ExportDocs.map((doc) => ({ status: doc.status, amount: doc.amount })),
          'КС2',
        ),
        columns: [...closeBaseColumns, { header: 'Статус', format: 'status' }],
        rows: ks2ExportDocs.map((doc) => [
          doc.contract,
          doc.contractDate,
          doc.work,
          counterpartyOf(doc),
          { text: doc.number || '—', url: doc.link || undefined },
          doc.date,
          doc.amount,
          doc.status ? statusLabel(doc.status) : '',
        ]),
      },
      {
        name: 'УПД',
        countLabel: 'УПД',
        defaultSelected: true,
        stats: [
          { label: 'УПД, шт.', value: formatNumber(updExportDocs.length) },
          { label: 'Сумма УПД', value: formatMoney(updDocsSum) },
        ],
        columns: closeBaseColumns,
        rows: updExportDocs.map((doc) => [
          doc.contract,
          doc.contractDate,
          doc.work,
          counterpartyOf(doc),
          { text: doc.number || '—', url: doc.link || undefined },
          doc.date,
          doc.amount,
        ]),
      },
    ];
  };

  return (
    <Drawer
      open
      onClose={onClose}
      onBack={onBack}
      title={name}
      size="wide"
      actions={
        <ExportActions
          compact
          defaultFileName={defaultExportName(
            `${kind === 'object' ? 'Объект' : 'Подрядчик'}_${name}`,
          )}
          getSheets={exportSheets}
          getMeta={exportMeta}
          disabled={relatedLoading}
        />
      }
    >
      <div className="space-y-4">
        <CardSnapshotToolbar />
        {snapshotComparison ? (
          <CardSnapshotComparison
            baseMetrics={snapshotComparison.base}
            compareMetrics={snapshotComparison.compare}
            baseDate={snapshotComparison.baseDate}
            compareDate={snapshotComparison.compareDate}
            changes={snapshotComparison.changes}
            onOpenContract={onOpenContract}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <MoneyTile
            label="Договоров"
            value={formatNumber(kpi.contractedUnique)}
            icon={Building2}
          />
          <MoneyTile
            label="Сумма"
            value={formatMoney(kpi.contractedCost)}
            valueTitle={formatMoney(kpi.contractedCost)}
            icon={Wallet}
          />
          <MoneyTile
            label="Оплачено"
            value={formatMoney(kpi.contractedPaid)}
            valueTitle={formatMoney(kpi.contractedPaid)}
            tone="text-accent"
            icon={Banknote}
          />
          <MoneyTile
            label="Закрыто"
            value={formatMoney(kpi.closedSum)}
            valueTitle={formatMoney(kpi.closedSum)}
            tone="text-success"
            icon={PieChart}
          />
          <MoneyTile
            label="Дебиторка"
            value={formatMoney(kpi.remainder)}
            valueTitle={formatMoney(kpi.remainder)}
            tone={kpi.remainder < 0 ? 'text-danger' : undefined}
            icon={CircleDollarSign}
          />
        </div>

        <ProgressTiles
          items={[
            {
              label: 'Оплачено от суммы договоров',
              shortLabel: 'Оплачено',
              percent: kpi.paidShare,
              hint: `${formatMoney(kpi.contractedPaid)} из ${formatMoney(kpi.contractedCost)}`,
              tone: 'text-accent',
            },
            {
              label: 'Закрыто от оплат',
              shortLabel: 'Закрыто',
              percent: kpi.closureShare,
              hint: `${formatMoney(kpi.closedSum)} из ${formatMoney(kpi.contractedPaid)}`,
              barClassName: 'bg-success',
              tone: 'text-success',
            },
          ]}
        />

        <CollapsibleStatsSection
          title="Договоры"
          icon={FileText}
          tone="bg-accent-soft text-accent"
          stats={contractStats}
          loading={false}
          empty={contractLines.length === 0}
          columns={3}
          persistKey={`${uiKey}:section:contracts`}
          onOpenExternal={() => onOpenContracts(kind, name)}
          openLabel={`Открыть договоры в реестре: ${name}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/35 px-3 py-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
              <button
                type="button"
                onClick={() => setContractsView('grouped')}
                className={cn(
                  'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                  contractsView === 'grouped'
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                {groupByLabel}
              </button>
              <button
                type="button"
                onClick={() => setContractsView('all')}
                className={cn(
                  'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                  contractsView === 'all'
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                Все договоры
              </button>
            </div>
            <span className="text-[11px] text-muted">
              {contractsView === 'grouped'
                ? `Клик по ${kind === 'object' ? 'подрядчику' : 'объекту'} — показать договоры`
                : 'Клик по строке — открыть карточку договора'}
            </span>
          </div>

          {contractsView === 'grouped' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-0 text-[12px]">
                <colgroup>
                  <col style={{ width: '26%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '16%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <SortableTh label={counterpartyLabel} sortKey="name" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} />
                    <SortableTh label="Договоров" sortKey="contracts" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                    <SortableTh label="Сумма" sortKey="cost" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                    <SortableTh label="Оплачено" sortKey="paid" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                    <SortableTh label="Закрыто" sortKey="closed" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                    <SortableTh label="Дебиторка" sortKey="toClose" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                  </tr>
                </thead>
                <tbody>
                  {sortedBreakdownLines.map((line) => {
                    const expanded = expandedGroups.has(line.name);
                    const groupKeyOf = (contractLine: ContractLine) =>
                      (kind === 'contractor' ? contractLine.object : contractLine.contractor) ||
                      'Не указано';
                    const groupLines = sortedContractLines.filter(
                      (contractLine) => groupKeyOf(contractLine) === line.name,
                    );

                    return (
                      <Fragment key={line.name}>
                        <tr
                          tabIndex={0}
                          className="cursor-pointer outline-none transition-colors hover:bg-surface-2/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40"
                          onClick={() => toggleGroup(line.name)}
                          onKeyDown={(event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              toggleGroup(line.name);
                            }
                          }}
                        >
                          <td className={cn(tdClass, 'font-medium text-ink')}>
                            <div className="flex min-w-0 items-center gap-1">
                              <Tooltip
                                content={
                                  expanded
                                    ? `Свернуть договоры: ${line.name}`
                                    : `Показать договоры: ${line.name}`
                                }
                              >
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    toggleGroup(line.name);
                                  }}
                                  className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left font-medium text-ink transition-colors hover:text-accent"
                                >
                                  <ChevronDown
                                    size={13}
                                    className={cn(
                                      'shrink-0 text-muted transition-transform duration-150',
                                      expanded && 'rotate-180 text-accent',
                                    )}
                                  />
                                  <span className="truncate">{line.name}</span>
                                </button>
                              </Tooltip>
                              {onOpenEntity ? (
                                <Tooltip content={`Открыть карточку: ${line.name}`}>
                                  <button
                                    type="button"
                                    aria-label={`Открыть карточку: ${line.name}`}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      onOpenEntity(line.name);
                                    }}
                                    className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                                  >
                                    <CounterpartyIcon size={13} />
                                  </button>
                                </Tooltip>
                              ) : null}
                            </div>
                          </td>
                          <td className={cn(tdClass, 'text-right tabular-nums')}>
                            {formatNumber(line.contracts)}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                            {formatMoney(line.cost)}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                            {formatMoney(line.paid)}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                            {formatMoney(line.closed)}
                          </td>
                          <td
                            className={cn(
                              tdClass,
                              'whitespace-nowrap text-right tabular-nums',
                              line.toClose < 0 && 'font-medium text-danger',
                            )}
                          >
                            {formatMoney(line.toClose)}
                          </td>
                        </tr>
                        {expanded ? (
                          <tr>
                            <td colSpan={6} className="border-b border-line/60 bg-surface-2/30 p-0">
                              <div className="p-3">
                                {groupLines.length === 0 ? (
                                  <p className="px-2 py-3 text-center text-[11px] text-muted">
                                    Нет договоров
                                  </p>
                                ) : (
                                  <div className="max-h-[360px] overflow-auto rounded-xl border border-line bg-surface">
                                    <ContractLinesTable
                                      lines={groupLines}
                                      showCounterparty={false}
                                      counterpartyLabel={counterpartyLabel}
                                      sort={contractsSort.sort}
                                      onSort={contractsSort.toggle}
                                      onOpenContract={onOpenContract}
                                      onOpenEntity={onOpenEntity}
                                      kind={kind}
                                      stickyHeader
                                      minWidthClass="min-w-[720px]"
                                    />
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <ContractLinesTable
                lines={sortedContractLines}
                showCounterparty
                counterpartyLabel={counterpartyLabel}
                sort={contractsSort.sort}
                onSort={contractsSort.toggle}
                onOpenContract={onOpenContract}
                onOpenEntity={onOpenEntity}
                kind={kind}
                stickyHeader
                minWidthClass="min-w-[860px]"
              />
            </div>
          )}
        </CollapsibleStatsSection>

        <CollapsibleStatsSection
          title="Оплаты"
          icon={Banknote}
          tone="bg-warning-soft text-warning"
          stats={paymentStats}
          loading={relatedLoading}
          empty={relatedState === 'ready' && payments.length === 0}
          columns={paymentColumns}
          persistKey={`${uiKey}:section:payments`}
        >
          {relatedState === 'error' ? (
            <ErrorNotice
              title="Оплаты недоступны"
              description={relatedError ?? undefined}
              action={
                <Button size="sm" onClick={() => void ensureRelated()}>
                  Повторить
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/35 px-3 py-2">
                <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => setPaymentsView('grouped')}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                      paymentsView === 'grouped'
                        ? 'bg-accent-soft text-accent'
                        : 'text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {kind === 'object' ? 'По подрядчикам' : 'По объектам'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentsView('all')}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                      paymentsView === 'all'
                        ? 'bg-accent-soft text-accent'
                        : 'text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    Все оплаты
                  </button>
                </div>
                <span className="text-[11px] text-muted">
                  {paymentsView === 'grouped'
                    ? 'Клик — раскрыть договоры и платежи'
                    : 'Все платежи'}
                </span>
              </div>
              {paymentsView === 'grouped' ? (
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-0 text-[12px]">
                    <colgroup>
                      <col style={{ width: 34 }} />
                      <col />
                      <col style={{ width: 110 }} />
                      <col style={{ width: 160 }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th className={thClass} />
                        <SortableTh
                          label={counterpartyLabel}
                          sortKey="name"
                          sort={paymentGroupsSort.sort}
                          onSort={paymentGroupsSort.toggle}
                          className={thClass}
                        />
                        <SortableTh
                          label="Платежей"
                          sortKey="count"
                          sort={paymentGroupsSort.sort}
                          onSort={paymentGroupsSort.toggle}
                          className={thClass}
                          alignRight
                        />
                        <SortableTh
                          label="Оплачено"
                          sortKey="sum"
                          sort={paymentGroupsSort.sort}
                          onSort={paymentGroupsSort.toggle}
                          className={thClass}
                          alignRight
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {sortedPaymentGroups.map((group) => {
                        const groupKey = `payments:${group.key}`;
                        const expanded = expandedGroups.has(groupKey);
                        return (
                          <Fragment key={groupKey}>
                            <tr
                              className="cursor-pointer transition-colors hover:bg-surface-2/50"
                              onClick={() => toggleGroup(groupKey)}
                            >
                              <td className={cn(tdClass, 'pr-0')}>
                                {expanded ? (
                                  <ChevronDown size={14} className="text-muted" />
                                ) : (
                                  <ChevronRight size={14} className="text-muted" />
                                )}
                              </td>
                              <td className={tdClass}>
                                <div className="w-full truncate font-medium text-ink">{group.name}</div>
                              </td>
                              <td className={cn(tdClass, 'text-right tabular-nums')}>
                                {formatNumber(group.count)}
                              </td>
                              <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                {formatMoney(group.sum)}
                              </td>
                            </tr>
                            {expanded ? (
                              <tr>
                                <td colSpan={4} className="border-b border-line/60 bg-surface-2/30 p-0">
                                  <div className="p-3">
                                    <div className="max-h-[340px] overflow-auto rounded-xl border border-line bg-surface">
                                      <table className="w-full min-w-[680px] table-fixed border-separate border-spacing-0 text-[12px]">
                                        <colgroup>
                                          <col style={{ width: 34 }} />
                                          <col />
                                          <col style={{ width: 110 }} />
                                          <col style={{ width: 200 }} />
                                        </colgroup>
                                        <thead>
                                          <tr>
                                            <th className={thClass} />
                                            <SortableTh
                                              label="Работа / договор"
                                              sortKey="work"
                                              sort={paymentContractsSort.sort}
                                              onSort={paymentContractsSort.toggle}
                                              className={thClassWrap}
                                            />
                                            <SortableTh
                                              label="Платежей"
                                              sortKey="count"
                                              sort={paymentContractsSort.sort}
                                              onSort={paymentContractsSort.toggle}
                                              className={thClassWrap}
                                              alignRight
                                            />
                                            <SortableTh
                                              label="Оплачено по договору"
                                              sortKey="sum"
                                              sort={paymentContractsSort.sort}
                                              onSort={paymentContractsSort.toggle}
                                              className={thClassWrap}
                                              alignRight
                                            />
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {sortByState(
                                            group.contractGroups,
                                            paymentContractsSort.sort,
                                            (contract, key) => {
                                              if (key === 'work') return contract.work;
                                              if (key === 'contract') return contract.contract;
                                              if (key === 'count') return contract.rows.length;
                                              return contract.sum;
                                            },
                                          ).map((contract) => {
                                            const contractKey = `payments:ct:${group.key}:${contract.key}`;
                                            const contractExpanded = expandedGroups.has(contractKey);
                                            return (
                                              <Fragment key={contractKey}>
                                                <tr
                                                  className="cursor-pointer transition-colors hover:bg-surface-2/60"
                                                  onClick={() => toggleGroup(contractKey)}
                                                >
                                                  <td className={cn(tdClass, 'pr-0')}>
                                                    {contractExpanded ? (
                                                      <ChevronDown size={13} className="text-muted" />
                                                    ) : (
                                                      <ChevronRight size={13} className="text-muted" />
                                                    )}
                                                  </td>
                                                  <td className={tdClass}>
                                                    <div className="w-full truncate font-medium text-ink">
                                                      {contract.work || '—'}
                                                    </div>
                                                    <div className="mt-0.5 w-full truncate text-[10px] leading-tight text-muted">
                                                      {contract.contract || '—'}
                                                    </div>
                                                  </td>
                                                  <td className={cn(tdClass, 'text-right tabular-nums')}>
                                                    {formatNumber(contract.rows.length)}
                                                  </td>
                                                  <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                                    {formatMoney(contract.sum)}
                                                  </td>
                                                </tr>
                                                {contractExpanded ? (
                                                  <tr>
                                                    <td colSpan={4} className="border-b border-line/60 bg-surface-2/20 p-0">
                                                      <div className="p-3">
                                                        <div className="max-h-[300px] overflow-auto rounded-xl border border-line bg-surface">
                                                          <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-0 text-[12px]">
                                                            <colgroup>
                                                              <col style={{ width: 96 }} />
                                                              <col style={{ width: 156 }} />
                                                              <col />
                                                            </colgroup>
                                                            <thead>
                                                              <tr>
                                                                <SortableTh
                                                                  label="Дата"
                                                                  sortKey="date"
                                                                  sort={paymentRowsSort.sort}
                                                                  onSort={paymentRowsSort.toggle}
                                                                  className={thClassWrap}
                                                                />
                                                                <SortableTh
                                                                  label="Сумма"
                                                                  sortKey="amount"
                                                                  sort={paymentRowsSort.sort}
                                                                  onSort={paymentRowsSort.toggle}
                                                                  className={thClassWrap}
                                                                  alignRight
                                                                />
                                                                <SortableTh
                                                                  label="Назначение"
                                                                  sortKey="purpose"
                                                                  sort={paymentRowsSort.sort}
                                                                  onSort={paymentRowsSort.toggle}
                                                                  className={thClassWrap}
                                                                />
                                                              </tr>
                                                            </thead>
                                                            <tbody>
                                                              {sortByState(
                                                                contract.rows,
                                                                paymentRowsSort.sort,
                                                                (row, key) => {
                                                                  if (key === 'date') return row.date;
                                                                  if (key === 'amount') return row.amount ?? 0;
                                                                  return row.purpose;
                                                                },
                                                              ).map((row, index) => (
                                                                <tr key={`${row.idH ?? 'x'}-${row.date}-${index}`}>
                                                                  <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                                                                    {formatDate(row.date)}
                                                                  </td>
                                                                  <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                                                    {formatMoney(row.amount)}
                                                                  </td>
                                                                  <td className={tdClass}>
                                                                    <div className="w-full truncate">{row.purpose || '—'}</div>
                                                                  </td>
                                                                </tr>
                                                              ))}
                                                            </tbody>
                                                          </table>
                                                        </div>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                ) : null}
                                              </Fragment>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-[12px]">
                    <colgroup>
                      <col />
                      <col style={{ width: 96 }} />
                      <col style={{ width: 156 }} />
                      <col style={{ width: 240 }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <SortableTh label="Работа / договор" sortKey="contract" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClassWrap} />
                        <SortableTh label="Дата" sortKey="date" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClassWrap} />
                        <SortableTh label="Сумма" sortKey="amount" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClassWrap} alignRight />
                        <SortableTh label="Назначение" sortKey="purpose" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClassWrap} />
                      </tr>
                    </thead>
                    <tbody>
                      {sortedPayments.map((row, index) => {
                        const line = row.idA !== null ? contractByIdA.get(row.idA) : undefined;
                        return (
                          <tr key={`${row.idH ?? 'x'}-${row.date}-${index}`} className="transition-colors hover:bg-surface-2/50">
                            <td className={tdClass}>
                              <div className="w-full truncate font-medium text-ink">
                                {line?.work || '—'}
                              </div>
                              <div className="mt-0.5 w-full truncate text-[10px] leading-tight text-muted">
                                {line?.contract || '—'}
                              </div>
                            </td>
                            <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                              {formatDate(row.date)}
                            </td>
                            <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                              {formatMoney(row.amount)}
                            </td>
                            <td className={tdClass}>
                              <div className="w-full truncate">{row.purpose || '—'}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </CollapsibleStatsSection>

        <CollapsibleStatsSection
          title="Закрытия"
          icon={PieChart}
          tone="bg-success-soft text-success"
          stats={closureStats}
          loading={relatedLoading}
          empty={relatedState === 'ready' && closings.length === 0}
          columns={4}
          persistKey={`${uiKey}:section:closures`}
          onOpenExternal={() => onOpenClosings(kind, name)}
          openLabel={`Открыть закрытия в отдельной таблице: ${name}`}
        >
          {relatedState === 'error' ? (
            <ErrorNotice
              title="Закрывающие документы недоступны"
              description={relatedError ?? undefined}
              action={
                <Button size="sm" onClick={() => void ensureRelated()}>
                  Повторить
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2/35 px-3 py-2">
                <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => setClosingsView('grouped')}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                      closingsView === 'grouped'
                        ? 'bg-accent-soft text-accent'
                        : 'text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {kind === 'object' ? 'По подрядчикам' : 'По объектам'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setClosingsView('all')}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                      closingsView === 'all'
                        ? 'bg-accent-soft text-accent'
                        : 'text-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    Все закрытия
                  </button>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Показать
                </span>
                {(
                  [
                    { kind: 'КС2' as const, count: ks2Docs.length },
                    { kind: 'УПД' as const, count: updDocs.length },
                  ]
                ).map(({ kind: docKind, count }) => {
                  const active = closingKinds.has(docKind);
                  return (
                    <button
                      key={docKind}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleClosingKind(docKind)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                        active
                          ? 'border-accent/60 bg-accent-soft text-accent'
                          : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                      )}
                    >
                      {docKind}
                      <span
                        className={cn(
                          'rounded-full px-1.5 text-[10px] font-semibold tabular-nums',
                          active ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted',
                        )}
                      >
                        {formatNumber(count)}
                      </span>
                    </button>
                  );
                })}
                <span className="ml-auto text-[11px] text-muted">
                  Показано {formatNumber(displayedClosings.length)} из{' '}
                  {formatNumber(sortedClosings.length)}
                </span>
              </div>
              {closingsView === 'grouped' ? (
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-[12px]">
                    <colgroup>
                      <col style={{ width: 34 }} />
                      <col />
                      <col style={{ width: 110 }} />
                      <col style={{ width: 160 }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th className={thClass} />
                        <SortableTh
                          label={counterpartyLabel}
                          sortKey="name"
                          sort={closingGroupsSort.sort}
                          onSort={closingGroupsSort.toggle}
                          className={thClass}
                        />
                        <SortableTh
                          label="Документов"
                          sortKey="count"
                          sort={closingGroupsSort.sort}
                          onSort={closingGroupsSort.toggle}
                          className={thClass}
                          alignRight
                        />
                        <SortableTh
                          label="Сумма"
                          sortKey="sum"
                          sort={closingGroupsSort.sort}
                          onSort={closingGroupsSort.toggle}
                          className={thClass}
                          alignRight
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {sortedClosingGroups.map((group) => {
                        const groupKey = `closings:${group.key}`;
                        const expanded = expandedGroups.has(groupKey);
                        return (
                          <Fragment key={groupKey}>
                            <tr
                              className="cursor-pointer transition-colors hover:bg-surface-2/50"
                              onClick={() => toggleGroup(groupKey)}
                            >
                              <td className={cn(tdClass, 'pr-0')}>
                                {expanded ? (
                                  <ChevronDown size={14} className="text-muted" />
                                ) : (
                                  <ChevronRight size={14} className="text-muted" />
                                )}
                              </td>
                              <td className={tdClass}>
                                <div className="w-full truncate font-medium text-ink">
                                  {group.name}
                                </div>
                              </td>
                              <td className={cn(tdClass, 'text-right tabular-nums')}>
                                {formatNumber(group.count)}
                              </td>
                              <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                {formatMoney(group.sum)}
                              </td>
                            </tr>
                            {expanded ? (
                              <tr>
                                <td colSpan={4} className="border-b border-line/60 bg-surface-2/30 p-0">
                                  <div className="p-3">
                                    <div className="max-h-[340px] overflow-auto rounded-xl border border-line bg-surface">
                                      <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-[12px]">
                                        <colgroup>
                                          <col style={{ width: 34 }} />
                                          <col />
                                          <col style={{ width: 105 }} />
                                          <col style={{ width: 105 }} />
                                          <col style={{ width: 185 }} />
                                        </colgroup>
                                        <thead>
                                          <tr>
                                            <th className={thClass} />
                                            <SortableTh
                                              label="Работа / договор"
                                              sortKey="work"
                                              sort={closingContractsSort.sort}
                                              onSort={closingContractsSort.toggle}
                                              className={thClassWrap}
                                            />
                                            <SortableTh
                                              label="Дата договора"
                                              sortKey="contractDate"
                                              sort={closingContractsSort.sort}
                                              onSort={closingContractsSort.toggle}
                                              className={thClassWrap}
                                            />
                                            <SortableTh
                                              label="Документов"
                                              sortKey="count"
                                              sort={closingContractsSort.sort}
                                              onSort={closingContractsSort.toggle}
                                              className={thClassWrap}
                                              alignRight
                                            />
                                            <SortableTh
                                              label="Сумма"
                                              sortKey="sum"
                                              sort={closingContractsSort.sort}
                                              onSort={closingContractsSort.toggle}
                                              className={thClassWrap}
                                              alignRight
                                            />
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {sortByState(
                                            group.contractGroups,
                                            closingContractsSort.sort,
                                            (contract, key) => {
                                              if (key === 'work') return contract.work;
                                              if (key === 'contract') return contract.contract;
                                              if (key === 'contractDate') return contract.contractDate;
                                              if (key === 'count') return contract.docs.length;
                                              return contract.sum;
                                            },
                                          ).map((contract) => {
                                            const contractKey = `closings:ct:${group.key}:${contract.key}`;
                                            const contractExpanded = expandedGroups.has(contractKey);
                                            return (
                                              <Fragment key={contractKey}>
                                                <tr
                                                  className="cursor-pointer transition-colors hover:bg-surface-2/60"
                                                  onClick={() => toggleGroup(contractKey)}
                                                >
                                                  <td className={cn(tdClass, 'pr-0')}>
                                                    {contractExpanded ? (
                                                      <ChevronDown size={13} className="text-muted" />
                                                    ) : (
                                                      <ChevronRight size={13} className="text-muted" />
                                                    )}
                                                  </td>
                                                  <td className={tdClass}>
                                                    <div className="w-full truncate font-medium text-ink">
                                                      {contract.work || '—'}
                                                    </div>
                                                    <div className="mt-0.5 w-full truncate text-[10px] leading-tight text-muted">
                                                      {contract.contract || '—'}
                                                    </div>
                                                  </td>
                                                  <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                                                    {formatDate(contract.contractDate)}
                                                  </td>
                                                  <td className={cn(tdClass, 'text-right tabular-nums')}>
                                                    {formatNumber(contract.docs.length)}
                                                  </td>
                                                  <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                                    {formatMoney(contract.sum)}
                                                  </td>
                                                </tr>
                                                {contractExpanded ? (
                                                  <tr>
                                                    <td colSpan={5} className="border-b border-line/60 bg-surface-2/20 p-0">
                                                      <div className="p-3">
                                                        <div className="max-h-[300px] overflow-auto rounded-xl border border-line bg-surface">
                                                          <table className="w-full min-w-[620px] table-fixed border-separate border-spacing-0 text-[12px]">
                                                            <colgroup>
                                                              <col style={{ width: 64 }} />
                                                              <col style={{ width: 120 }} />
                                                              <col style={{ width: 110 }} />
                                                              <col style={{ width: 150 }} />
                                                              <col />
                                                            </colgroup>
                                                            <thead>
                                                              <tr>
                                                                <SortableTh
                                                                  label="Тип"
                                                                  sortKey="kind"
                                                                  sort={closingDocsSort.sort}
                                                                  onSort={closingDocsSort.toggle}
                                                                  className={thClassWrap}
                                                                />
                                                                <SortableTh
                                                                  label="Номер"
                                                                  sortKey="number"
                                                                  sort={closingDocsSort.sort}
                                                                  onSort={closingDocsSort.toggle}
                                                                  className={thClassWrap}
                                                                />
                                                                <SortableTh
                                                                  label="Дата"
                                                                  sortKey="date"
                                                                  sort={closingDocsSort.sort}
                                                                  onSort={closingDocsSort.toggle}
                                                                  className={thClassWrap}
                                                                />
                                                                <SortableTh
                                                                  label="Сумма"
                                                                  sortKey="amount"
                                                                  sort={closingDocsSort.sort}
                                                                  onSort={closingDocsSort.toggle}
                                                                  className={thClassWrap}
                                                                  alignRight
                                                                />
                                                                <SortableTh
                                                                  label="Статус"
                                                                  sortKey="status"
                                                                  sort={closingDocsSort.sort}
                                                                  onSort={closingDocsSort.toggle}
                                                                  className={thClassWrap}
                                                                  alignRight
                                                                />
                                                              </tr>
                                                            </thead>
                                                            <tbody>
                                                              {sortByState(
                                                                contract.docs,
                                                                closingDocsSort.sort,
                                                                (doc, key) => {
                                                                  if (key === 'kind') return doc.kind;
                                                                  if (key === 'number') return doc.number;
                                                                  if (key === 'date') return doc.date;
                                                                  if (key === 'amount') return doc.amount ?? 0;
                                                                  return doc.status;
                                                                },
                                                              ).map((doc) => (
                                                                <tr key={doc.key}>
                                                                  <td className={tdClass}>
                                                                    <Badge tone={doc.kind === 'КС2' ? 'accent' : 'info'}>
                                                                      {doc.kind}
                                                                    </Badge>
                                                                  </td>
                                                                  <td className={cn(tdClass, 'font-medium')}>
                                                                    {doc.number ? (
                                                                      doc.link ? (
                                                                        <a
                                                                          href={doc.link}
                                                                          target="_blank"
                                                                          rel="noopener noreferrer"
                                                                          className="text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                                                                        >
                                                                          {doc.number}
                                                                        </a>
                                                                      ) : (
                                                                        <span className="text-ink">{doc.number}</span>
                                                                      )
                                                                    ) : (
                                                                      '—'
                                                                    )}
                                                                  </td>
                                                                  <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                                                                    {formatDate(doc.date)}
                                                                  </td>
                                                                  <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                                                                    {formatMoney(doc.amount)}
                                                                  </td>
                                                                  <td className={cn(tdClass, 'text-right')}>
                                                                    {doc.status ? (
                                                                      <Badge tone={statusTone(doc.status)}>
                                                                        {statusLabel(doc.status)}
                                                                      </Badge>
                                                                    ) : (
                                                                      '—'
                                                                    )}
                                                                  </td>
                                                                </tr>
                                                              ))}
                                                            </tbody>
                                                          </table>
                                                        </div>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                ) : null}
                                              </Fragment>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[1100px] table-fixed border-separate border-spacing-0 text-[12px]">
                  <colgroup>
                    <col style={{ width: '26%' }} />
                    <col style={{ width: '6%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '13%' }} />
                    <col style={{ width: '14%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <SortableTh
                        label="Работа / договор"
                        sortKey="contract"
                        sort={closingsSort.sort}
                        onSort={closingsSort.toggle}
                        className={thClassWrap}
                      />
                      <SortableTh label="Тип" sortKey="kind" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} />
                      <SortableTh label="Номер" sortKey="number" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} />
                      <SortableTh label="Дата" sortKey="date" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} />
                      <SortableTh label="Дата договора" sortKey="contractDate" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} />
                      <th className={thClassWrap}>{counterpartyLabel}</th>
                      <SortableTh label="Сумма" sortKey="amount" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} alignRight />
                      <SortableTh label="Статус" sortKey="status" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClassWrap} alignRight />
                    </tr>
                  </thead>
                  <tbody>
                    {displayedClosings.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-3 py-6 text-center text-xs text-muted">
                          Нет документов выбранных типов
                        </td>
                      </tr>
                    ) : (
                      displayedClosings.map((doc) => (
                        <tr key={doc.key} className="transition-colors hover:bg-surface-2/50">
                          <td className={tdClass}>
                            <div className="w-full truncate font-medium text-ink">
                              {doc.work || '—'}
                            </div>
                            <div className="mt-0.5 w-full truncate text-[10px] leading-tight text-muted">
                              {doc.contract || '—'}
                            </div>
                          </td>
                          <td className={tdClass}>
                            <Badge tone={doc.kind === 'КС2' ? 'accent' : 'info'}>{doc.kind}</Badge>
                          </td>
                          <td className={cn(tdClass, 'font-medium')}>
                            {doc.number ? (
                              doc.link ? (
                                <Tooltip content="Открыть документ в новой вкладке">
                                  <a
                                    href={doc.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                                  >
                                    {doc.number}
                                  </a>
                                </Tooltip>
                              ) : (
                                <span className="text-ink">{doc.number}</span>
                              )
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                            {formatDate(doc.date)}
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                            {formatDate(doc.contractDate)}
                          </td>
                          <td className={tdClass}>
                            <div className="w-full truncate">
                              {(kind === 'object' ? doc.contractor : doc.object) || '—'}
                            </div>
                          </td>
                          <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                            {formatMoney(doc.amount)}
                          </td>
                          <td className={cn(tdClass, 'text-right')}>
                            {doc.status ? (
                              <Badge tone={statusTone(doc.status)}>{statusLabel(doc.status)}</Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </>
          )}
        </CollapsibleStatsSection>
      </div>
    </Drawer>
  );
}
