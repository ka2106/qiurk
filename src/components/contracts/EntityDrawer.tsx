import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  ChevronRight,
  CircleDollarSign,
  FileText,
  MapPin,
  PieChart,
  Users,
  Wallet,
} from 'lucide-react';
import { computeKpiFromSummary, EMPTY_KPI, isPricedContract } from '../../data/selectors';
import { useQiurkData } from '../../hooks/useQiurkData';
import { excludeCisObjects } from '../../lib/cis';
import { cn } from '../../lib/cn';
import {
  formatDate,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import { stripLinks } from '../../lib/links';
import { buildPaymentPurposeStats, type SectionStat } from '../../lib/sectionStats';
import { sortByState, useSortState } from '../../lib/sort';
import { statusGroupOf, statusLabel, statusTone } from '../../lib/status';
import type { DogovorRow, OplataRow } from '../../types/qiurk';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { CollapsibleStatsSection } from '../ui/CollapsibleStatsSection';
import { Drawer } from '../ui/Drawer';
import { ErrorNotice } from '../ui/Feedback';
import { Meter } from '../ui/Meter';
import { SortableTh } from '../ui/SortableTh';

const thClass =
  'whitespace-nowrap border-b border-line bg-surface-2/80 px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.07em] text-muted';
const tdClass =
  'overflow-hidden border-b border-line/60 px-2 py-2 align-middle text-[12px] text-ink-soft';

interface ContractLine {
  idA: number;
  idH: number;
  work: string;
  contract: string;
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
  kind: 'КС2' | 'УПД';
  number: string;
  date: string;
  amount: number | null;
  status: string;
}

function sumOf<T>(rows: T[], getValue: (row: T) => number | null): number {
  return rows.reduce((sum, row) => sum + (getValue(row) ?? 0), 0);
}

function MoneyTile({
  label,
  value,
  title,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  title?: string;
  tone?: string;
  icon?: typeof Wallet;
}) {
  return (
    <div
      className="rounded-xl border border-line bg-surface-2/55 px-3 py-2.5 transition-shadow hover:shadow-sm"
      title={title}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{label}</p>
        {Icon ? <Icon size={13} className="shrink-0 text-muted/70" /> : null}
      </div>
      <p className={cn('mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums text-ink', tone)}>
        {value}
      </p>
    </div>
  );
}

export interface EntityDrawerProps {
  kind: 'contractor' | 'object';
  name: string | null;
  onClose: () => void;
  onBack?: () => void;
  onOpenContract: (idA: number, idH: number) => void;
  onOpenEntity?: (name: string) => void;
}

export function EntityDrawer({
  kind,
  name,
  onClose,
  onBack,
  onOpenContract,
  onOpenEntity,
}: EntityDrawerProps) {
  const {
    contracts,
    summary,
    related,
    relatedState,
    relatedError,
    ensureRelated,
    excludeCis,
  } = useQiurkData();

  const contractsSort = useSortState<
    'work' | 'counterparty' | 'cost' | 'paid' | 'closed' | 'toClose'
  >('cost', true);
  const breakdownSort = useSortState<
    'name' | 'contracts' | 'cost' | 'paid' | 'closed' | 'toClose'
  >('cost', true);
  const paymentsSort = useSortState<'date' | 'contract' | 'amount' | 'purpose' | 'status'>(
    'date',
    true,
  );
  const closingsSort = useSortState<'contract' | 'kind' | 'number' | 'date' | 'amount' | 'status'>(
    'date',
    true,
  );
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const [closingKinds, setClosingKinds] = useState<Set<'КС2' | 'УПД'>>(
    new Set(['КС2', 'УПД']),
  );

  function handleSectionOpen(key: string, open: boolean) {
    setOpenSections((previous) => {
      const next = new Set(previous);
      if (open) next.add(key);
      else next.delete(key);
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
      .filter(
        (row) =>
          (row.idA !== null && activeIds.has(row.idA)) ||
          (row.idA === null &&
            (kind === 'object' ? row.object === name : row.contractor === name)),
      )
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [related.oplaty, relatedState, activeIds, kind, name]);

  const closings = useMemo<ClosingDoc[]>(() => {
    if (relatedState !== 'ready') return [];
    const docs: ClosingDoc[] = [];

    for (const row of related.ks2) {
      if (!activeIds.has(row.idA)) continue;
      docs.push({
        key: `ks2-${row.idH}-${row.ksNum}-${row.dateKs}`,
        idA: row.idA,
        contract: contractByIdA.get(row.idA)?.contract ?? `idA ${row.idA}`,
        kind: 'КС2',
        number: row.ksNum,
        date: row.dateKs,
        amount: row.sumKs,
        status: row.status,
      });
    }

    for (const row of related.upd) {
      if (!activeIds.has(row.idA)) continue;
      docs.push({
        key: `upd-${row.idH}-${row.updNum}-${row.dateUpd}`,
        idA: row.idA,
        contract: contractByIdA.get(row.idA)?.contract ?? `idA ${row.idA}`,
        kind: 'УПД',
        number: row.updNum,
        date: row.dateUpd,
        amount: row.sumUpd,
        status: '',
      });
    }

    return docs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [related.ks2, related.upd, relatedState, activeIds, contractByIdA]);

  const kpi = useMemo(
    () => (summary ? computeKpiFromSummary(baseRows, summary) : EMPTY_KPI),
    [baseRows, summary],
  );

  if (!name) return null;

  const relatedLoading = relatedState === 'loading' || relatedState === 'idle';

  const contractCost = sumOf(contractLines, (line) => line.cost);
  const contractPaid = sumOf(contractLines, (line) => line.paid);
  const contractClosed = sumOf(contractLines, (line) => line.closed);
  const contractToClose = contractPaid - contractClosed;
  const paymentSum = sumOf(payments, (row) => row.amount);
  const ks2Docs = closings.filter((doc) => doc.kind === 'КС2');
  const updDocs = closings.filter((doc) => doc.kind === 'УПД');
  const ks2DocsSum = sumOf(ks2Docs, (doc) => doc.amount);
  const updDocsSum = sumOf(updDocs, (doc) => doc.amount);
  const closingsSum = ks2DocsSum + updDocsSum;

  const sortedContractLines = sortByState(contractLines, contractsSort.sort, (line, key) => {
    if (key === 'work') return line.work;
    if (key === 'counterparty') return kind === 'contractor' ? line.object : line.contractor;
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
    if (key === 'date') return doc.date;
    if (key === 'kind') return doc.kind;
    if (key === 'contract') return doc.contract;
    return doc.status;
  });
  const displayedClosings = sortedClosings.filter((doc) => closingKinds.has(doc.kind));

  const breakdownTitle = kind === 'object' ? 'Подрядчики' : 'Объекты';
  const counterpartyLabel = kind === 'object' ? 'Подрядчик' : 'Объект';

  const contractStats: SectionStat[] = [
    {
      label: 'Договоров',
      value: formatNumber(contractLines.length),
      hint: `${formatNumber(breakdownLines.length)} ${kind === 'object' ? 'подрядчиков' : 'объектов'}`,
    },
    { label: 'Сумма', value: formatMoneyCompact(contractCost) },
    {
      label: 'Оплачено',
      value: formatMoneyCompact(contractPaid),
      hint: `${formatPercent(kpi.paidShare)} от суммы`,
    },
    {
      label: 'Закрыто',
      value: formatMoneyCompact(contractClosed),
      hint: `${formatPercent(kpi.closureShare)} от оплат`,
    },
    { label: 'К закрытию', value: formatMoneyCompact(contractToClose) },
  ];

  const breakdownStats: SectionStat[] = [
    {
      label: breakdownTitle,
      value: formatNumber(breakdownLines.length),
      hint: `договоров: ${formatNumber(contractLines.length)}`,
    },
    { label: 'Сумма', value: formatMoneyCompact(contractCost) },
    {
      label: 'Оплачено',
      value: formatMoneyCompact(contractPaid),
      hint: `${formatPercent(kpi.paidShare)} от суммы`,
    },
    {
      label: 'Закрыто',
      value: formatMoneyCompact(contractClosed),
      hint: `${formatPercent(kpi.closureShare)} от оплат`,
    },
    { label: 'К закрытию', value: formatMoneyCompact(contractToClose) },
  ];

  const paymentStats = buildPaymentPurposeStats(payments, paymentSum);

  const closureStats: SectionStat[] = [
    {
      label: 'Документов',
      value: formatNumber(closings.length),
      hint: `КС2 ${formatNumber(ks2Docs.length)} · УПД ${formatNumber(updDocs.length)}`,
    },
    { label: 'Сумма', value: formatMoneyCompact(closingsSum) },
    { label: 'КС2', value: formatNumber(ks2Docs.length), hint: formatMoneyCompact(ks2DocsSum) },
    { label: 'УПД', value: formatNumber(updDocs.length), hint: formatMoneyCompact(updDocsSum) },
  ];

  return (
    <Drawer
      open
      onClose={onClose}
      onBack={onBack}
      title={name}
      expanded={openSections.size > 0}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <MoneyTile
            label="Договоров"
            value={formatNumber(kpi.contractedUnique)}
            icon={Building2}
          />
          <MoneyTile
            label="Сумма"
            value={formatMoneyCompact(kpi.contractedCost)}
            title={formatMoney(kpi.contractedCost)}
            icon={Wallet}
          />
          <MoneyTile
            label="Оплачено"
            value={formatMoneyCompact(kpi.contractedPaid)}
            title={formatMoney(kpi.contractedPaid)}
            icon={Banknote}
          />
          <MoneyTile
            label="Закрыто"
            value={formatMoneyCompact(kpi.closedSum)}
            title={formatMoney(kpi.closedSum)}
            icon={PieChart}
          />
          <MoneyTile
            label="К закрытию"
            value={formatMoneyCompact(kpi.remainder)}
            title={formatMoney(kpi.remainder)}
            tone={kpi.remainder < 0 ? 'text-warning' : undefined}
            icon={CircleDollarSign}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface-2/40 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="text-muted">Оплачено от суммы договоров</span>
              <span className="font-semibold tabular-nums text-ink">
                {formatPercent(kpi.paidShare)}
              </span>
            </div>
            <Meter value={kpi.paidShare} className="mt-2" />
            <div className="mt-1.5 text-[11px] text-muted">
              {formatMoneyCompact(kpi.contractedPaid)} из {formatMoneyCompact(kpi.contractedCost)}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface-2/40 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="text-muted">Закрыто от оплат</span>
              <span className="font-semibold tabular-nums text-ink">
                {formatPercent(kpi.closureShare)}
              </span>
            </div>
            <Meter value={kpi.closureShare} className="mt-2" barClassName="bg-success" />
            <div className="mt-1.5 text-[11px] text-muted">
              {formatMoneyCompact(kpi.closedSum)} из {formatMoneyCompact(kpi.contractedPaid)}
            </div>
          </div>
        </div>

        <CollapsibleStatsSection
          onOpenChange={(open) => handleSectionOpen('contracts', open)}
          title="Договоры"
          icon={FileText}
          tone="bg-accent-soft text-accent"
          stats={contractStats}
          loading={false}
          empty={contractLines.length === 0}
          columns={5}
        >
          <div className="overflow-hidden">
            <table className="w-full table-fixed border-separate border-spacing-0 text-[12px]">
              <colgroup>
                <col style={{ width: '20%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '4%' }} />
              </colgroup>
              <thead>
                <tr>
                  <SortableTh label="Вид работ" sortKey="work" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} />
                  <SortableTh label={counterpartyLabel} sortKey="counterparty" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} />
                  <SortableTh label="Сумма" sortKey="cost" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} alignRight />
                  <SortableTh label="Оплачено" sortKey="paid" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} alignRight />
                  <SortableTh label="Закрыто" sortKey="closed" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} alignRight />
                  <SortableTh label="К закрытию" sortKey="toClose" sort={contractsSort.sort} onSort={contractsSort.toggle} className={thClass} alignRight />
                  <th className={thClass} />
                </tr>
              </thead>
              <tbody>
                {sortedContractLines.map((line) => (
                  <tr
                    key={line.idA}
                    className="cursor-pointer transition-colors hover:bg-accent-soft/45"
                    onClick={() => onOpenContract(line.idA, line.idH)}
                  >
                    <td className={tdClass}>
                      <button
                        type="button"
                        title={`${line.work} — ${line.contract}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenContract(line.idA, line.idH);
                        }}
                        className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-accent"
                      >
                        {line.work}
                      </button>
                      <span
                        className="block w-full truncate text-[10px] leading-tight text-muted"
                        title={line.contract}
                      >
                        {line.contract}
                      </span>
                    </td>
                    <td className={tdClass}>
                      {onOpenEntity ? (
                        <button
                          type="button"
                          title={`Открыть карточку: ${kind === 'contractor' ? line.object : line.contractor}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpenEntity(kind === 'contractor' ? line.object : line.contractor);
                          }}
                          className="block w-full truncate text-left text-ink-soft transition-colors hover:text-accent hover:underline"
                        >
                          {kind === 'contractor' ? line.object : line.contractor}
                        </button>
                      ) : (
                        <div
                          className="w-full truncate"
                          title={kind === 'contractor' ? line.object : line.contractor}
                        >
                          {kind === 'contractor' ? line.object : line.contractor}
                        </div>
                      )}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                      {formatMoney(line.cost)}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      <div>{formatMoney(line.paid)}</div>
                      <div className="text-[10px] text-muted">{formatPercent(line.paidShare)}</div>
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      <div>{formatMoney(line.closed)}</div>
                      <div className="text-[10px] text-muted">
                        {formatPercent(line.closureShare)} от оплат
                      </div>
                    </td>
                    <td
                      className={cn(
                        tdClass,
                        'whitespace-nowrap text-right tabular-nums',
                        line.toClose < 0 && 'font-medium text-warning',
                      )}
                    >
                      {formatMoney(line.toClose)}
                    </td>
                    <td className={tdClass}>
                      <button
                        type="button"
                        aria-label={`Открыть договор ${line.contract}`}
                        title="Открыть карточку договора"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenContract(line.idA, line.idH);
                        }}
                        className="grid size-6 place-items-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsibleStatsSection>

        <CollapsibleStatsSection
          onOpenChange={(open) => handleSectionOpen('breakdown', open)}
          title={breakdownTitle}
          icon={kind === 'object' ? Users : MapPin}
          tone="bg-info-soft text-info"
          stats={breakdownStats}
          loading={false}
          empty={breakdownLines.length === 0}
          columns={5}
        >
          <div className="overflow-hidden">
            <table className="w-full table-fixed border-separate border-spacing-0 text-[12px]">
              <colgroup>
                <col style={{ width: '24%' }} />
                <col style={{ width: '12%' }} />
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
                  <SortableTh label="К закрытию" sortKey="toClose" sort={breakdownSort.sort} onSort={breakdownSort.toggle} className={thClass} alignRight />
                </tr>
              </thead>
              <tbody>
                {sortedBreakdownLines.map((line) => (
                  <tr key={line.name} className="transition-colors hover:bg-surface-2/50">
                    <td className={cn(tdClass, 'font-medium text-ink')}>
                      {onOpenEntity ? (
                        <button
                          type="button"
                          title={`Открыть карточку: ${line.name}`}
                          onClick={() => onOpenEntity(line.name)}
                          className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                        >
                          {line.name}
                        </button>
                      ) : (
                        <div className="w-full truncate" title={line.name}>
                          {line.name}
                        </div>
                      )}
                    </td>
                    <td className={cn(tdClass, 'text-right tabular-nums')}>
                      {formatNumber(line.contracts)}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                      {formatMoney(line.cost)}
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      <div>{formatMoney(line.paid)}</div>
                      <div className="text-[10px] text-muted">{formatPercent(line.paidShare)}</div>
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                      <div>{formatMoney(line.closed)}</div>
                      <div className="text-[10px] text-muted">{formatPercent(line.closureShare)}</div>
                    </td>
                    <td
                      className={cn(
                        tdClass,
                        'whitespace-nowrap text-right tabular-nums',
                        line.toClose < 0 && 'font-medium text-warning',
                      )}
                    >
                      {formatMoney(line.toClose)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsibleStatsSection>

        <CollapsibleStatsSection
          onOpenChange={(open) => handleSectionOpen('payments', open)}
          title="Оплаты"
          icon={Banknote}
          tone="bg-warning-soft text-warning"
          stats={paymentStats}
          loading={relatedLoading}
          empty={relatedState === 'ready' && payments.length === 0}
          columns={4}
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
            <div className="max-h-[420px] overflow-y-auto overflow-x-hidden">
              <table className="w-full table-fixed border-separate border-spacing-0 text-[12px]">
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '25%' }} />
                  <col style={{ width: '16%' }} />
                  <col style={{ width: '29%' }} />
                  <col style={{ width: '17%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <SortableTh label="Дата" sortKey="date" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClass} />
                    <SortableTh label="Договор" sortKey="contract" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClass} />
                    <SortableTh label="Сумма" sortKey="amount" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClass} alignRight />
                    <SortableTh label="Назначение" sortKey="purpose" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClass} />
                    <SortableTh label="Статус" sortKey="status" sort={paymentsSort.sort} onSort={paymentsSort.toggle} className={thClass} />
                  </tr>
                </thead>
                <tbody>
                  {sortedPayments.map((row, index) => {
                    const line = row.idA !== null ? contractByIdA.get(row.idA) : undefined;
                    return (
                      <tr key={`${row.idH ?? 'x'}-${row.date}-${index}`} className="transition-colors hover:bg-surface-2/50">
                        <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                          {formatDate(row.date)}
                        </td>
                        <td className={tdClass}>
                          <div className="w-full truncate" title={line?.contract}>
                            {line?.contract || '—'}
                          </div>
                        </td>
                        <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                          {formatMoney(row.amount)}
                        </td>
                        <td className={tdClass}>
                          <div className="w-full truncate" title={row.purpose}>
                            {row.purpose || '—'}
                          </div>
                        </td>
                        <td className={tdClass}>
                          {row.status ? (
                            <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CollapsibleStatsSection>

        <CollapsibleStatsSection
          onOpenChange={(open) => handleSectionOpen('closures', open)}
          title="Закрытия"
          icon={PieChart}
          tone="bg-success-soft text-success"
          stats={closureStats}
          loading={relatedLoading}
          empty={relatedState === 'ready' && closings.length === 0}
          columns={4}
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
              <div className="max-h-[420px] overflow-y-auto overflow-x-hidden">
                <table className="w-full table-fixed border-separate border-spacing-0 text-[12px]">
                  <colgroup>
                    <col style={{ width: '26%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '28%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <SortableTh
                        label="Договор"
                        sortKey="contract"
                        sort={closingsSort.sort}
                        onSort={closingsSort.toggle}
                        className={thClass}
                      />
                      <SortableTh label="Тип" sortKey="kind" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClass} />
                      <SortableTh label="Номер" sortKey="number" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClass} />
                      <SortableTh label="Дата" sortKey="date" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClass} />
                      <SortableTh label="Сумма" sortKey="amount" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClass} alignRight />
                      <SortableTh label="Статус" sortKey="status" sort={closingsSort.sort} onSort={closingsSort.toggle} className={thClass} alignRight />
                    </tr>
                  </thead>
                  <tbody>
                    {displayedClosings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-6 text-center text-xs text-muted"
                        >
                          Нет документов выбранных типов
                        </td>
                      </tr>
                    ) : (
                      displayedClosings.map((doc) => (
                        <tr key={doc.key} className="transition-colors hover:bg-surface-2/50">
                          <td className={tdClass}>
                            <div className="w-full truncate font-medium text-ink" title={doc.contract}>
                              {doc.contract}
                            </div>
                          </td>
                          <td className={tdClass}>
                            <Badge tone={doc.kind === 'КС2' ? 'accent' : 'info'}>{doc.kind}</Badge>
                          </td>
                          <td className={cn(tdClass, 'font-medium text-ink')}>{doc.number || '—'}</td>
                          <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                            {formatDate(doc.date)}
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
            </>
          )}
        </CollapsibleStatsSection>
      </div>
    </Drawer>
  );
}
