import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  Hourglass,
  MapPin,
  RotateCcw,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { TextInput } from '../components/ui/Controls';
import { DatePicker } from '../components/ui/DatePicker';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { MultiSelect } from '../components/ui/MultiSelect';
import { SortableTh } from '../components/ui/SortableTh';
import { StatCard } from '../components/ui/StatCard';
import { Tooltip } from '../components/ui/Tooltip';
import { contractedIds } from '../data/selectors';
import { errorMessage, fetchKs2Cached, fetchUpdCached } from '../data/source';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { formatDate, formatMoney, formatMoneyCompact, formatNumber } from '../lib/format';
import { extractLinks, stripLinks } from '../lib/links';
import { buildReturnCardTarget, type ReturnCardTarget } from '../lib/returnCard';
import { useSortState, type SortState } from '../lib/sort';
import { statusLabel, statusTone } from '../lib/status';
import type { Ks2Row, UpdRow } from '../types/qiurk';

type ClosingKind = 'КС2' | 'УПД';
type KindFilter = 'all' | 'ks2' | 'upd';
type ClosingSortKey =
  | 'kind'
  | 'number'
  | 'date'
  | 'contract'
  | 'object'
  | 'contractor'
  | 'amount'
  | 'status';

interface ClosingDocRow {
  key: string;
  idA: number;
  contract: string;
  object: string;
  contractor: string;
  work: string;
  kind: ClosingKind;
  number: string;
  date: string;
  amount: number | null;
  status: string;
  link: string;
  search: string;
}

const thClass =
  'sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle text-[12px] text-ink-soft';

function parseKindFilter(value: string | null): KindFilter {
  if (value === 'ks2' || value === 'upd') return value;
  return 'all';
}

function parseCost(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

const costFilterFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function formatCostFilter(value: string): string {
  const parsed = parseCost(value);
  return parsed === null ? value : costFilterFormat.format(parsed);
}

function docFromKs2(row: Ks2Row): ClosingDocRow {
  const contract = stripLinks(row.contract) || row.contract || `idA ${row.idA}`;
  return {
    key: `ks2-${row.idH}-${row.ksNum}-${row.dateKs}`,
    idA: row.idA,
    contract,
    object: row.object,
    contractor: row.contractor,
    work: row.work,
    kind: 'КС2',
    number: row.ksNum,
    date: row.dateKs,
    amount: row.sumKs,
    status: row.status,
    link: row.linkUrl || extractLinks(row.payment)[0] || '',
    search: `${contract} ${row.object} ${row.contractor} ${row.work} ${row.ksNum}`.toLowerCase(),
  };
}

function docFromUpd(row: UpdRow): ClosingDocRow {
  const contract = stripLinks(row.contract) || row.contract || `idA ${row.idA}`;
  return {
    key: `upd-${row.idH}-${row.updNum}-${row.dateUpd}`,
    idA: row.idA,
    contract,
    object: row.object,
    contractor: row.contractor,
    work: row.work,
    kind: 'УПД',
    number: row.updNum,
    date: row.dateUpd,
    amount: row.sumUpd,
    status: '',
    link: row.linkUrl || extractLinks(row.payment)[0] || '',
    search: `${contract} ${row.object} ${row.contractor} ${row.work} ${row.updNum}`.toLowerCase(),
  };
}

interface ClosingsTableProps {
  rows: ClosingDocRow[];
  sort: SortState<ClosingSortKey>;
  onSort: (key: ClosingSortKey) => void;
  selectedObjects: string[];
  selectedContractors: string[];
  onOpenContract: (idA: number) => void;
  onToggleObject: (value: string) => void;
  onToggleContractor: (value: string) => void;
}

function ClosingsTable({
  rows,
  sort,
  onSort,
  selectedObjects,
  selectedContractors,
  onOpenContract,
  onToggleObject,
  onToggleContractor,
}: ClosingsTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowHeight = 46;
  // TanStack Virtual несовместим с React Compiler; компонент сознательно не мемоизируется.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 14,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rows.length]);

  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
      : 0;

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label="Реестр закрытий"
      tabIndex={0}
      className="table-scroll h-[min(68vh,760px)] min-h-[420px] overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/30"
    >
      <table className="w-full min-w-[1120px] table-fixed border-separate border-spacing-0 text-[12px]">
        <colgroup>
          <col style={{ width: 72 }} />
          <col style={{ width: 110 }} />
          <col style={{ width: 92 }} />
          <col style={{ width: 230 }} />
          <col style={{ width: 150 }} />
          <col style={{ width: 190 }} />
          <col style={{ width: 140 }} />
          <col style={{ width: 140 }} />
        </colgroup>
        <thead>
          <tr>
            <SortableTh label="Тип" sortKey="kind" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Номер" sortKey="number" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Дата" sortKey="date" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Договор" sortKey="contract" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Объект" sortKey="object" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Подрядчик" sortKey="contractor" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh
              label="Сумма"
              sortKey="amount"
              sort={sort}
              onSort={onSort}
              className={thClass}
              alignRight
            />
            <SortableTh
              label="Статус"
              sortKey="status"
              sort={sort}
              onSort={onSort}
              className={thClass}
              alignRight
            />
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 ? (
            <tr aria-hidden>
              <td colSpan={8} className="h-0 p-0" style={{ height: paddingTop }} />
            </tr>
          ) : null}

          {virtualRows.map((virtualRow) => {
            const doc = rows[virtualRow.index];
            const objectActive = selectedObjects.includes(doc.object);
            const contractorActive = selectedContractors.includes(doc.contractor);

            return (
              <tr
                key={doc.key}
                style={{ height: rowHeight }}
                className="transition-colors hover:bg-accent-soft/35"
              >
                <td className={tdClass}>
                  <Badge tone={doc.kind === 'КС2' ? 'accent' : 'info'}>{doc.kind}</Badge>
                </td>
                <td className={cn(tdClass, 'whitespace-nowrap')}>
                  {doc.number ? (
                    doc.link ? (
                      <Tooltip content="Открыть документ в новой вкладке">
                        <a
                          href={doc.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
                        >
                          {doc.number}
                        </a>
                      </Tooltip>
                    ) : (
                      <span className="font-medium text-ink">{doc.number}</span>
                    )
                  ) : (
                    '—'
                  )}
                </td>
                <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                  {formatDate(doc.date)}
                </td>
                <td className={tdClass}>
                  <Tooltip content={`Открыть карточку договора: ${doc.contract}`}>
                    <button
                      type="button"
                      onClick={() => onOpenContract(doc.idA)}
                      className="block w-full truncate text-left font-medium text-ink transition-colors hover:text-accent hover:underline"
                    >
                      {doc.contract}
                    </button>
                  </Tooltip>
                </td>
                <td className={tdClass}>
                  <Tooltip
                    content={
                      objectActive
                        ? `Снять фильтр по объекту: ${doc.object}`
                        : `Фильтровать по объекту: ${doc.object}`
                    }
                  >
                    <button
                      type="button"
                      aria-pressed={objectActive}
                      onClick={() => onToggleObject(doc.object)}
                      className={cn(
                        'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                        objectActive ? 'text-accent' : 'text-ink-soft',
                      )}
                    >
                      {objectActive ? (
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                      ) : null}
                      <span className="truncate">{doc.object || '—'}</span>
                    </button>
                  </Tooltip>
                </td>
                <td className={tdClass}>
                  <Tooltip
                    content={
                      contractorActive
                        ? `Снять фильтр по подрядчику: ${doc.contractor}`
                        : `Фильтровать по подрядчику: ${doc.contractor}`
                    }
                  >
                    <button
                      type="button"
                      aria-pressed={contractorActive}
                      onClick={() => onToggleContractor(doc.contractor)}
                      className={cn(
                        'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                        contractorActive ? 'text-accent' : 'text-ink-soft',
                      )}
                    >
                      {contractorActive ? (
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                      ) : null}
                      <span className="truncate">{doc.contractor || '—'}</span>
                    </button>
                  </Tooltip>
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
            );
          })}

          {paddingBottom > 0 ? (
            <tr aria-hidden>
              <td colSpan={8} className="h-0 p-0" style={{ height: paddingBottom }} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Tooltip content={`Убрать фильтр: ${label}`}>
      <button
        type="button"
        aria-label={`Убрать фильтр: ${label}`}
        onClick={onRemove}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/70 px-2.5 py-1 text-[11px] font-medium text-accent transition-colors hover:border-accent/60"
      >
        <span className="max-w-[240px] truncate">{label}</span>
        <X size={12} className="shrink-0 text-accent/70" />
      </button>
    </Tooltip>
  );
}

export function ClosingsPage() {
  usePageTitle('Закрытия');

  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const {
    contracts,
    related,
    contractsState,
    relatedState,
    relatedError,
    error,
    excludeCis,
    ensureRelated,
    reload,
  } = useQiurkData();

  const [localData, setLocalData] = useState<{ ks2: Ks2Row[]; upd: UpdRow[] } | null>(null);
  const [localState, setLocalState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    relatedState === 'idle' ? 'loading' : 'idle',
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [localReloadToken, setLocalReloadToken] = useState(0);

  useEffect(() => {
    if (relatedState !== 'idle') return;
    let active = true;
    Promise.all([fetchKs2Cached(), fetchUpdCached()])
      .then(([ks2, upd]) => {
        if (!active) return;
        setLocalData({ ks2, upd });
        setLocalState('ready');
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setLocalError(errorMessage(loadError));
        setLocalState('error');
      });
    return () => {
      active = false;
    };
  }, [relatedState, localReloadToken]);

  const providerHasRelated = relatedState !== 'idle';
  const effectiveState = providerHasRelated ? relatedState : localState;
  const effectiveRelated = providerHasRelated ? related : localData;
  const effectiveError = providerHasRelated ? relatedError : localError;

  const retryRelated = () => {
    if (providerHasRelated) {
      void ensureRelated();
    } else {
      setLocalState('loading');
      setLocalError(null);
      setLocalReloadToken((value) => value + 1);
    }
  };

  const searchKey = params.toString();
  const urlState = useMemo(() => {
    const parsed = new URLSearchParams(searchKey);
    return {
      objects: parsed.getAll('object').filter(Boolean),
      contractors: parsed.getAll('contractor').filter(Boolean),
      query: parsed.get('q') ?? '',
      kind: parseKindFilter(parsed.get('kind')),
      dateFrom: parsed.get('dateFrom') ?? '',
      dateTo: parsed.get('dateTo') ?? '',
      costFrom: parsed.get('costFrom') ?? '',
      costTo: parsed.get('costTo') ?? '',
      statuses: parsed.getAll('status').filter(Boolean),
    };
  }, [searchKey]);
  const {
    objects: selectedObjects,
    contractors: selectedContractors,
    query,
    kind: kindFilter,
    dateFrom,
    dateTo,
    costFrom,
    costTo,
    statuses: selectedStatuses,
  } = urlState;

  const [search, setSearch] = useState(query);
  const [searchTerm, setSearchTerm] = useState(query);
  const [syncedSearch, setSyncedSearch] = useState(query);

  if (query !== syncedSearch) {
    setSyncedSearch(query);
    setSearch(query);
    setSearchTerm(query);
  }

  useEffect(() => {
    if (search === searchTerm) return;
    const timer = window.setTimeout(() => setSearchTerm(search), 300);
    return () => window.clearTimeout(timer);
  }, [search, searchTerm]);

  const updateParams = (updater: (next: URLSearchParams) => void) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        updater(next);
        return next;
      },
      { replace: true, state: location.state },
    );
  };

  useEffect(() => {
    if (searchTerm === query) return;
    updateParams((next) => {
      if (searchTerm) next.set('q', searchTerm);
      else next.delete('q');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, query]);

  const baseContracts = useMemo(
    () => (excludeCis ? excludeCisObjects(contracts) : contracts),
    [contracts, excludeCis],
  );
  const activeIds = useMemo(() => contractedIds(baseContracts), [baseContracts]);

  const allDocs = useMemo<ClosingDocRow[]>(() => {
    if (effectiveState !== 'ready' || !effectiveRelated) return [];
    let ks2Rows = effectiveRelated.ks2.filter((row) => activeIds.has(row.idA));
    let updRows = effectiveRelated.upd.filter((row) => activeIds.has(row.idA));
    if (excludeCis) {
      ks2Rows = excludeCisObjects(ks2Rows);
      updRows = excludeCisObjects(updRows);
    }
    return [...ks2Rows.map(docFromKs2), ...updRows.map(docFromUpd)];
  }, [effectiveRelated, effectiveState, activeIds, excludeCis]);

  const objectOptions = useMemo(
    () =>
      [...new Set(allDocs.map((doc) => doc.object).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [allDocs],
  );
  const contractorOptions = useMemo(
    () =>
      [...new Set(allDocs.map((doc) => doc.contractor).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [allDocs],
  );

  const preStatusFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const fromCost = parseCost(costFrom);
    const toCost = parseCost(costTo);
    return allDocs.filter((doc) => {
      if (kindFilter === 'ks2' && doc.kind !== 'КС2') return false;
      if (kindFilter === 'upd' && doc.kind !== 'УПД') return false;
      if (selectedObjects.length > 0 && !selectedObjects.includes(doc.object)) return false;
      if (selectedContractors.length > 0 && !selectedContractors.includes(doc.contractor)) {
        return false;
      }
      if (dateFrom && (!doc.date || doc.date < dateFrom)) return false;
      if (dateTo && (!doc.date || doc.date > dateTo)) return false;
      const amount = doc.amount ?? 0;
      if (fromCost !== null && amount < fromCost) return false;
      if (toCost !== null && amount > toCost) return false;
      if (q && !doc.search.includes(q)) return false;
      return true;
    });
  }, [
    allDocs,
    searchTerm,
    kindFilter,
    selectedObjects,
    selectedContractors,
    dateFrom,
    dateTo,
    costFrom,
    costTo,
  ]);

  const filtered = useMemo(() => {
    if (selectedStatuses.length === 0) return preStatusFiltered;
    return preStatusFiltered.filter(
      (doc) => doc.kind === 'КС2' && selectedStatuses.includes(statusLabel(doc.status)),
    );
  }, [preStatusFiltered, selectedStatuses]);

  const statusStats = useMemo(() => {
    const map = new Map<string, { status: string; count: number; sum: number }>();
    for (const doc of preStatusFiltered) {
      if (doc.kind !== 'КС2') continue;
      const status = statusLabel(doc.status);
      const entry = map.get(status) ?? { status, count: 0, sum: 0 };
      entry.count += 1;
      entry.sum += doc.amount ?? 0;
      map.set(status, entry);
    }
    for (const status of selectedStatuses) {
      if (!map.has(status)) map.set(status, { status, count: 0, sum: 0 });
    }
    return [...map.values()].sort(
      (a, b) =>
        b.count - a.count ||
        b.sum - a.sum ||
        a.status.localeCompare(b.status, 'ru'),
    );
  }, [preStatusFiltered, selectedStatuses]);

  const sort = useSortState<ClosingSortKey>('date', true);
  const sorted = useMemo(() => {
    const rows = [...filtered];
    const { key, desc } = sort.sort;
    rows.sort((a, b) => {
      let diff: number;
      if (key === 'amount') {
        diff = (a.amount ?? 0) - (b.amount ?? 0);
      } else if (key === 'date') {
        diff = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      } else {
        const valueA =
          key === 'kind'
            ? a.kind
            : key === 'number'
              ? a.number
              : key === 'contract'
                ? a.contract
                : key === 'object'
                  ? a.object
                  : key === 'contractor'
                    ? a.contractor
                    : a.status;
        const valueB =
          key === 'kind'
            ? b.kind
            : key === 'number'
              ? b.number
              : key === 'contract'
                ? b.contract
                : key === 'object'
                  ? b.object
                  : key === 'contractor'
                    ? b.contractor
                    : b.status;
        diff = valueA.localeCompare(valueB, 'ru', { numeric: true });
      }
      return desc ? -diff : diff;
    });
    return rows;
  }, [filtered, sort.sort]);

  const stats = useMemo(() => {
    let totalSum = 0;
    let ks2Sum = 0;
    let updSum = 0;
    let ks2Count = 0;
    let updCount = 0;
    let ks2PaidSum = 0;
    let ks2PaidCount = 0;
    let ks2WorkSum = 0;
    let ks2WorkCount = 0;
    let ks2WaitingCount = 0;
    const objectsSet = new Set<string>();
    const contractorsSet = new Set<string>();
    for (const doc of filtered) {
      const amount = doc.amount ?? 0;
      totalSum += amount;
      if (doc.object) objectsSet.add(doc.object);
      if (doc.contractor) contractorsSet.add(doc.contractor);
      if (doc.kind === 'КС2') {
        ks2Count++;
        ks2Sum += amount;
        const status = (doc.status || '').trim().toLowerCase();
        if (status === 'оплачено') {
          ks2PaidCount++;
          ks2PaidSum += amount;
        } else if (status === 'ожидаем кс') {
          ks2WaitingCount++;
        } else {
          ks2WorkCount++;
          ks2WorkSum += amount;
        }
      } else {
        updCount++;
        updSum += amount;
      }
    }
    return {
      totalSum,
      ks2Sum,
      updSum,
      ks2Count,
      updCount,
      ks2PaidSum,
      ks2PaidCount,
      ks2WorkSum,
      ks2WorkCount,
      ks2WaitingCount,
      objectsCount: objectsSet.size,
      contractorsCount: contractorsSet.size,
    };
  }, [filtered]);
  const {
    totalSum,
    ks2Sum,
    updSum,
    ks2Count,
    updCount,
    ks2PaidSum,
    ks2PaidCount,
    ks2WorkSum,
    ks2WorkCount,
    ks2WaitingCount,
    objectsCount,
    contractorsCount,
  } = stats;

  const activeFiltersCount =
    selectedObjects.length +
    selectedContractors.length +
    selectedStatuses.length +
    (kindFilter !== 'all' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (costFrom.trim() ? 1 : 0) +
    (costTo.trim() ? 1 : 0) +
    (searchTerm.trim() ? 1 : 0);

  const patchObjects = (values: string[]) =>
    updateParams((next) => {
      next.delete('object');
      for (const value of values) next.append('object', value);
    });

  const patchContractors = (values: string[]) =>
    updateParams((next) => {
      next.delete('contractor');
      for (const value of values) next.append('contractor', value);
    });

  const patchKind = (value: KindFilter) =>
    updateParams((next) => {
      if (value === 'all') next.delete('kind');
      else next.set('kind', value);
    });

  const patchParam = (key: string, value: string) =>
    updateParams((next) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });

  const toggleObject = (value: string) =>
    patchObjects(
      selectedObjects.includes(value)
        ? selectedObjects.filter((item) => item !== value)
        : [...selectedObjects, value],
    );

  const toggleContractor = (value: string) =>
    patchContractors(
      selectedContractors.includes(value)
        ? selectedContractors.filter((item) => item !== value)
        : [...selectedContractors, value],
    );

  const patchStatuses = (values: string[]) =>
    updateParams((next) => {
      next.delete('status');
      for (const value of values) next.append('status', value);
    });

  const toggleStatus = (value: string) =>
    patchStatuses(
      selectedStatuses.includes(value)
        ? selectedStatuses.filter((item) => item !== value)
        : [...selectedStatuses, value],
    );

  const reset = () => {
    setSearch('');
    setSearchTerm('');
    updateParams((next) => {
      next.delete('object');
      next.delete('contractor');
      next.delete('status');
      next.delete('kind');
      next.delete('dateFrom');
      next.delete('dateTo');
      next.delete('costFrom');
      next.delete('costTo');
      next.delete('q');
    });
  };

  const openContract = (idA: number) => {
    navigate(`/contracts?contract=${idA}`, { state: location.state });
  };

  if (contractsState === 'loading') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Реестр" title="Закрытия" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-4 h-7 w-32" />
            </div>
          ))}
        </div>
        <Card className="p-5">
          <Skeleton className="h-[420px] w-full" />
        </Card>
      </div>
    );
  }

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Реестр" title="Закрытия" />
        <ErrorNotice
          title="Данные недоступны"
          description={error ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  if (effectiveState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Реестр" title="Закрытия" />
        <ErrorNotice
          title="Закрывающие документы недоступны"
          description={effectiveError ?? undefined}
          action={
            <Button size="sm" onClick={retryRelated}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  const relatedLoading = effectiveState === 'idle' || effectiveState === 'loading';
  const stateReturnCard = (location.state as { returnToCard?: ReturnCardTarget } | null)
    ?.returnToCard;
  const backToCard =
    stateReturnCard ??
    (selectedObjects.length === 1
      ? buildReturnCardTarget('object', selectedObjects[0])
      : selectedContractors.length === 1
        ? buildReturnCardTarget('contractor', selectedContractors[0])
        : null);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Реестр"
        title="Закрытия"
        actions={
          backToCard ? (
            <Tooltip content={backToCard.title}>
              <Button
                size="sm"
                onClick={() => navigate(backToCard.to)}
                aria-label={backToCard.title}
                className="border-accent/35 bg-accent-soft/60 text-accent hover:border-accent/55 hover:bg-accent-soft"
              >
                <ArrowLeft size={14} />
                {backToCard.label}
              </Button>
            </Tooltip>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <StatCard
          label="Сумма"
          value={formatMoney(totalSum)}
          hint={`${formatNumber(filtered.length)} шт.`}
          icon={Banknote}
          tone="accent"
          size="compact"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2"
          value={formatMoney(ks2Sum)}
          hint={`${formatNumber(ks2Count)} шт.`}
          icon={ClipboardList}
          tone="info"
          size="compact"
          loading={relatedLoading}
        />
        <StatCard
          label="УПД"
          value={formatMoney(updSum)}
          hint={`${formatNumber(updCount)} шт.`}
          icon={FileCheck2}
          tone="success"
          size="compact"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2 оплачено"
          value={formatMoney(ks2PaidSum)}
          hint={`${formatNumber(ks2PaidCount)} шт.`}
          icon={CheckCircle2}
          tone="success"
          size="compact"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2 в работе"
          value={formatMoney(ks2WorkSum)}
          hint={`${formatNumber(ks2WorkCount)} шт.`}
          icon={Clock}
          tone="info"
          size="compact"
          loading={relatedLoading}
        />
        <StatCard
          label="Ожидаем КС"
          value={formatNumber(ks2WaitingCount)}
          icon={Hourglass}
          tone="warning"
          size="compact"
          loading={relatedLoading}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line bg-gradient-to-b from-surface-2/45 via-surface to-surface px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,1.2fr)_minmax(240px,1fr)_minmax(200px,0.8fr)_auto_auto] lg:items-end">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <Search size={12} /> Поиск
                </span>
                <TextInput
                  type="search"
                  icon={<Search size={16} />}
                  placeholder=""
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  trailing={
                    search ? (
                      <button
                        type="button"
                        aria-label="Очистить поиск"
                        onClick={() => setSearch('')}
                        className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                      >
                        <X size={14} />
                      </button>
                    ) : null
                  }
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <CalendarDays size={12} className="shrink-0 text-muted/75" /> Период
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <DatePicker
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(value) => patchParam('dateFrom', value)}
                  />
                  <DatePicker
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(value) => patchParam('dateTo', value)}
                  />
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <Wallet size={12} className="shrink-0 text-muted/75" /> Стоимость
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <TextInput
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    placeholder="от"
                    value={costFrom}
                    onChange={(event) => patchParam('costFrom', event.target.value)}
                  />
                  <TextInput
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    placeholder="до"
                    value={costTo}
                    onChange={(event) => patchParam('costTo', event.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Тип
                </span>
                <div className="inline-flex h-10 items-center gap-1 rounded-xl border border-line bg-surface p-1">
                  {(
                    [
                      { value: 'all' as const, label: 'Все' },
                      { value: 'ks2' as const, label: 'КС2' },
                      { value: 'upd' as const, label: 'УПД' },
                    ]
                  ).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={kindFilter === option.value}
                      onClick={() => patchKind(option.value)}
                      className={cn(
                        'h-8 rounded-lg px-3 text-[12px] font-medium transition-colors',
                        kindFilter === option.value
                          ? 'bg-accent-soft text-accent'
                          : 'text-muted hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                onClick={reset}
                disabled={activeFiltersCount === 0}
                className={cn(
                  'h-10 rounded-xl border-line-strong bg-surface px-3.5 text-[13px] shadow-sm transition-all',
                  activeFiltersCount > 0 &&
                    'border-accent/40 bg-accent-soft/50 text-accent hover:-translate-y-px hover:shadow-card',
                )}
              >
                <RotateCcw size={15} />
                Сбросить
                {activeFiltersCount > 0 ? (
                  <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-4 text-on-accent">
                    {activeFiltersCount}
                  </span>
                ) : null}
              </Button>
            </div>

            {activeFiltersCount > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Применено
                </span>
                {selectedObjects.map((value) => (
                  <FilterChip
                    key={`object:${value}`}
                    label={`Объект: ${value}`}
                    onRemove={() => toggleObject(value)}
                  />
                ))}
                {selectedContractors.map((value) => (
                  <FilterChip
                    key={`contractor:${value}`}
                    label={`Подрядчик: ${value}`}
                    onRemove={() => toggleContractor(value)}
                  />
                ))}
                {selectedStatuses.map((value) => (
                  <FilterChip
                    key={`status:${value}`}
                    label={`Статус КС2: ${value}`}
                    onRemove={() => toggleStatus(value)}
                  />
                ))}
                {dateFrom ? (
                  <FilterChip
                    label={`Дата от: ${formatDate(dateFrom)}`}
                    onRemove={() => patchParam('dateFrom', '')}
                  />
                ) : null}
                {dateTo ? (
                  <FilterChip
                    label={`Дата до: ${formatDate(dateTo)}`}
                    onRemove={() => patchParam('dateTo', '')}
                  />
                ) : null}
                {costFrom.trim() ? (
                  <FilterChip
                    label={`Стоимость от: ${formatCostFilter(costFrom)}`}
                    onRemove={() => patchParam('costFrom', '')}
                  />
                ) : null}
                {costTo.trim() ? (
                  <FilterChip
                    label={`Стоимость до: ${formatCostFilter(costTo)}`}
                    onRemove={() => patchParam('costTo', '')}
                  />
                ) : null}
                {kindFilter !== 'all' ? (
                  <FilterChip
                    label={`Тип: ${kindFilter === 'ks2' ? 'КС2' : 'УПД'}`}
                    onRemove={() => patchKind('all')}
                  />
                ) : null}
                {searchTerm.trim() ? (
                  <FilterChip
                    label={`Поиск: «${searchTerm.trim()}»`}
                    onRemove={() => {
                      setSearch('');
                      setSearchTerm('');
                      patchParam('q', '');
                    }}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-b border-line bg-gradient-to-r from-surface-2/60 via-surface to-surface-2/40 px-4 py-3 sm:grid-cols-2 sm:px-5">
          <MultiSelect
            tile={{
              icon: MapPin,
              label: 'Объекты',
              tone: 'bg-info-soft text-info',
              value: relatedLoading ? '…' : formatNumber(objectsCount),
            }}
            options={objectOptions}
            selected={selectedObjects}
            onChange={patchObjects}
            placeholder="Все объекты"
            searchPlaceholder="Поиск объекта…"
          />
          <MultiSelect
            tile={{
              icon: Users,
              label: 'Подрядчики',
              tone: 'bg-success-soft text-success',
              value: relatedLoading ? '…' : formatNumber(contractorsCount),
            }}
            options={contractorOptions}
            selected={selectedContractors}
            onChange={patchContractors}
            placeholder="Все подрядчики"
            searchPlaceholder="Поиск подрядчика…"
          />
        </div>

        <div className="border-b border-line bg-surface px-4 py-3 sm:px-5">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            <ClipboardList size={12} /> Статусы КС2
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
            {relatedLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-7 w-28 rounded-lg" />
              ))
            ) : statusStats.length === 0 ? (
              <span className="px-1 text-[11px] text-muted">Нет КС2 в выборке</span>
            ) : (
              statusStats.map((entry) => {
                const active = selectedStatuses.includes(entry.status);
                return (
                  <Tooltip
                    key={entry.status}
                    content={`${entry.status}: ${formatNumber(entry.count)} шт. · ${formatMoney(entry.sum)}`}
                  >
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleStatus(entry.status)}
                      className={cn(
                        'inline-flex items-baseline gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] transition-colors',
                        active
                          ? 'bg-accent-soft text-accent'
                          : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      <span className="font-medium">{entry.status}</span>
                      <span
                        className={cn(
                          'text-[11px] font-semibold tabular-nums',
                          active ? 'text-accent' : 'text-muted',
                        )}
                      >
                        {formatNumber(entry.count)}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] tabular-nums',
                          active ? 'text-accent/70' : 'text-muted/75',
                        )}
                      >
                        {formatMoneyCompact(entry.sum)}
                      </span>
                    </button>
                  </Tooltip>
                );
              })
            )}
          </div>
        </div>

        {relatedLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <EmptyState
            title="Закрывающих документов не найдено"
            description="Измените фильтры или сбросьте их — в реестре есть данные по другим объектам и подрядчикам."
          />
        ) : (
          <ClosingsTable
            rows={sorted}
            sort={sort.sort}
            onSort={sort.toggle}
            selectedObjects={selectedObjects}
            selectedContractors={selectedContractors}
            onOpenContract={openContract}
            onToggleObject={toggleObject}
            onToggleContractor={toggleContractor}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2/35 px-4 py-2.5 text-[11px] text-muted sm:px-5">
          <span className="inline-flex items-center gap-1.5">
            <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold tabular-nums text-ink">
              {formatNumber(sorted.length)}
            </span>
            документов из {formatNumber(allDocs.length)}
          </span>
          <span className="hidden md:inline">
            Клик по названию объекта или подрядчика — фильтр, по договору — карточка договора
          </span>
        </div>
      </Card>
    </div>
  );
}
