import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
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
import { TableSettingsControls } from '../components/contracts/TableSettingsControls';
import { PageHeader } from '../components/layout/PageHeader';
import { ClosingsTable } from '../components/closings/ClosingsTable';
import {
  CLOSING_COLUMN_LABELS,
  CLOSING_COLUMN_ORDER,
  CLOSINGS_DENSITY_KEY,
  CLOSINGS_HIDDEN_COLUMNS_KEY,
  docFromKs2,
  docFromUpd,
  formatCostFilter,
  parseCost,
  parseKindFilter,
  type ClosingDocRow,
  type ClosingSortKey,
  type KindFilter,
} from '../components/closings/closingsModel';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { TextInput } from '../components/ui/Controls';
import { DatePicker } from '../components/ui/DatePicker';
import { ExportActions } from '../components/ui/ExportActions';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { FilterChip } from '../components/ui/FilterChip';
import { MultiSelect } from '../components/ui/MultiSelect';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatCard } from '../components/ui/StatCard';
import { Tooltip } from '../components/ui/Tooltip';
import { contractedIds } from '../data/selectors';
import { errorMessage, fetchKs2Cached, fetchUpdCached } from '../data/source';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { useTableSettings } from '../hooks/useTableSettings';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { collectExportContext } from '../lib/exportShared';
import { buildClosingTiles } from '../lib/sectionStats';
import { defaultExportName, type ExportMeta, type ExportRequestOptions } from '../lib/excel';
import { formatDate, formatMoney, formatMoneyCompact, formatNumber } from '../lib/format';
import { buildReturnCardTarget, type ReturnCardTarget } from '../lib/returnCard';
import { useSortState } from '../lib/sort';
import { statusLabel } from '../lib/status';
import type { Ks2Row, UpdRow } from '../types/qiurk';

function sortClosingDocs(
  rows: readonly ClosingDocRow[],
  sortState: { key: ClosingSortKey; desc: boolean },
): ClosingDocRow[] {
  const nextRows = [...rows];
  const { key, desc } = sortState;
  nextRows.sort((a, b) => {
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
              : key === 'work'
                ? a.work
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
              : key === 'work'
                ? b.work
                : key === 'object'
                  ? b.object
                  : key === 'contractor'
                    ? b.contractor
                    : b.status;
      diff = valueA.localeCompare(valueB, 'ru', { numeric: true });
    }
    return desc ? -diff : diff;
  });
  return nextRows;
}

export function ClosingsPage() {
  usePageTitle('Закрытия');

  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const {
    contracts,
    related,
    meta,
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
    const contractUrlByIdA = new Map(
      contracts
        .filter((row) => row.contractUrl)
        .map((row) => [row.idA, row.contractUrl] as const),
    );
    const updDocs = updRows.map(docFromUpd).map((doc) =>
      doc.link ? doc : { ...doc, link: contractUrlByIdA.get(doc.idA) ?? '' },
    );
    return [...ks2Rows.map(docFromKs2), ...updDocs];
  }, [contracts, effectiveRelated, effectiveState, activeIds, excludeCis]);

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
  const sorted = useMemo(() => sortClosingDocs(filtered, sort.sort), [filtered, sort.sort]);
  const sortedAll = useMemo(() => sortClosingDocs(allDocs, sort.sort), [allDocs, sort.sort]);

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
    let ks2WaitingSum = 0;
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
          ks2WaitingSum += amount;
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
      ks2WaitingSum,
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
    ks2WaitingSum,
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

  const tableSettings = useTableSettings({
    densityKey: CLOSINGS_DENSITY_KEY,
    hiddenKey: CLOSINGS_HIDDEN_COLUMNS_KEY,
    columns: CLOSING_COLUMN_LABELS,
  });
  const { density, hiddenColumns } = tableSettings;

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

  const openObjectCard = (value: string) => {
    navigate(`/entities?objectCard=${encodeURIComponent(value)}`, {
      state: { cardDepth: 2 },
    });
  };

  const openContractorCard = (value: string) => {
    navigate(`/entities?contractorCard=${encodeURIComponent(value)}`, {
      state: { cardDepth: 2 },
    });
  };

  if (contractsState === 'loading') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Закрытия" />
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex h-full items-start gap-2 rounded-card border border-line bg-surface p-2.5 shadow-card sm:gap-3 sm:p-3.5 lg:p-4"
            >
              <Skeleton className="size-7 shrink-0 rounded-lg sm:size-9 sm:rounded-xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3 w-16 sm:w-20" />
                <Skeleton className="mt-2 h-4 w-20 sm:h-5 sm:w-24" />
                <Skeleton className="mt-2 h-3 w-14 sm:w-16" />
              </div>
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
        <PageHeader title="Закрытия" />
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
        <PageHeader title="Закрытия" />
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

  const buildExportMeta = (options: ExportRequestOptions): ExportMeta => {
    const note = excludeCis ? 'Города CIS исключены из выгрузки' : undefined;
    const source = options.scope === 'all' ? allDocs : filtered;
    const ks2Count = source.reduce((count, doc) => count + (doc.kind === 'КС2' ? 1 : 0), 0);
    const stats = [
      { label: 'Документов, шт.', value: formatNumber(source.length) },
      { label: 'КС2, шт.', value: formatNumber(ks2Count) },
      { label: 'УПД, шт.', value: formatNumber(source.length - ks2Count) },
    ];
    const context = collectExportContext(source);
    if (options.scope === 'all') {
      return {
        title: 'Реестр закрытий',
        subtitle: 'Все закрывающие документы (без фильтров)',
        sourceDate: meta?.exportedAt,
        note,
        stats,
        context,
      };
    }
    const applied: string[] = [];
    if (searchTerm.trim()) applied.push(`Поиск: «${searchTerm.trim()}»`);
    if (kindFilter !== 'all') applied.push(`Тип: ${kindFilter === 'ks2' ? 'КС2' : 'УПД'}`);
    if (selectedObjects.length > 0) applied.push(`Объект: ${selectedObjects.join(', ')}`);
    if (selectedContractors.length > 0) {
      applied.push(`Подрядчик: ${selectedContractors.join(', ')}`);
    }
    if (selectedStatuses.length > 0) applied.push(`Статус КС2: ${selectedStatuses.join(', ')}`);
    if (dateFrom || dateTo) {
      applied.push(
        `Период: ${dateFrom ? formatDate(dateFrom) : '…'} — ${dateTo ? formatDate(dateTo) : '…'}`,
      );
    }
    if (costFrom.trim() || costTo.trim()) {
      applied.push(
        `Сумма: ${costFrom.trim() ? `от ${formatCostFilter(costFrom)}` : ''}${
          costTo.trim() ? ` до ${formatCostFilter(costTo)}` : ''
        }`.trim(),
      );
    }
    return {
      title: 'Реестр закрытий',
      subtitle: 'Текущая выборка',
      sourceDate: meta?.exportedAt,
      filters: applied,
      note,
      stats,
      context,
    };
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Закрытия"
        actions={
          <>
            {backToCard ? (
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
            ) : null}
            <ExportActions
              defaultFileName={defaultExportName('Закрытия')}
              disabled={relatedLoading}
              availableScopes={['filtered', 'all']}
              getMeta={buildExportMeta}
              getSheets={({ scope }) => {
                const source = scope === 'all' ? sortedAll : sorted;
                const ks2Rows = source.filter((doc) => doc.kind === 'КС2');
                const updRows = source.filter((doc) => doc.kind === 'УПД');
                const baseColumns = [
                  { header: 'Номер', defaultSelected: !hiddenColumns.has('number') },
                  {
                    header: 'Дата',
                    format: 'date' as const,
                    defaultSelected: !hiddenColumns.has('date'),
                  },
                  { header: 'Договор', defaultSelected: !hiddenColumns.has('contract') },
                  { header: 'Вид работ', defaultSelected: !hiddenColumns.has('work') },
                  {
                    header: 'Объект',
                    defaultSelected: !hiddenColumns.has('object'),
                    noWrap: true,
                  },
                  { header: 'Подрядчик', defaultSelected: !hiddenColumns.has('contractor') },
                  {
                    header: 'Сумма',
                    format: 'money' as const,
                    defaultSelected: !hiddenColumns.has('amount'),
                  },
                ];
                return [
                  {
                    name: 'КС2',
                    countLabel: 'КС2',
                    defaultSelected: true,
                    stats: buildClosingTiles(
                      ks2Rows.map((doc) => ({ status: doc.status, amount: doc.amount })),
                      'КС2',
                    ),
                    columns: [
                      ...baseColumns,
                      {
                        header: 'Статус',
                        format: 'status' as const,
                        defaultSelected: !hiddenColumns.has('status'),
                      },
                    ],
                    rows: ks2Rows.map((doc) => [
                      { text: doc.number || '—', url: doc.link || undefined },
                      doc.date,
                      doc.contract,
                      doc.work,
                      doc.object,
                      doc.contractor,
                      doc.amount,
                      doc.status ? statusLabel(doc.status) : '',
                    ]),
                  },
                  {
                    name: 'УПД',
                    countLabel: 'УПД',
                    defaultSelected: true,
                    stats: [
                      { label: 'УПД, шт.', value: formatNumber(updRows.length) },
                      {
                        label: 'Сумма УПД',
                        value: formatMoney(updRows.reduce((sum, doc) => sum + (doc.amount ?? 0), 0)),
                      },
                    ],
                    columns: baseColumns,
                    rows: updRows.map((doc) => [
                      { text: doc.number || '—', url: doc.link || undefined },
                      doc.date,
                      doc.contract,
                      doc.work,
                      doc.object,
                      doc.contractor,
                      doc.amount,
                    ]),
                  },
                ];
              }}
            />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Сумма"
          value={formatMoneyCompact(totalSum)}
          valueTitle={formatMoney(totalSum)}
          hint={`${formatNumber(filtered.length)} шт.`}
          icon={Banknote}
          tone="accent"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2"
          value={formatMoneyCompact(ks2Sum)}
          valueTitle={formatMoney(ks2Sum)}
          hint={`${formatNumber(ks2Count)} шт.`}
          icon={ClipboardList}
          tone="info"
          loading={relatedLoading}
        />
        <StatCard
          label="УПД"
          value={formatMoneyCompact(updSum)}
          valueTitle={formatMoney(updSum)}
          hint={`${formatNumber(updCount)} шт.`}
          icon={FileCheck2}
          tone="success"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2 оплачено"
          value={formatMoneyCompact(ks2PaidSum)}
          valueTitle={formatMoney(ks2PaidSum)}
          hint={`${formatNumber(ks2PaidCount)} шт.`}
          icon={CheckCircle2}
          tone="success"
          loading={relatedLoading}
        />
        <StatCard
          label="КС2 в работе"
          value={formatMoneyCompact(ks2WorkSum)}
          valueTitle={formatMoney(ks2WorkSum)}
          hint={`${formatNumber(ks2WorkCount)} шт.`}
          icon={Clock}
          tone="info"
          loading={relatedLoading}
        />
        <StatCard
          label="Ожидаем КС"
          value={formatMoneyCompact(ks2WaitingSum)}
          valueTitle={formatMoney(ks2WaitingSum)}
          hint={`${formatNumber(ks2WaitingCount)} шт.`}
          icon={Hourglass}
          tone="warning"
          loading={relatedLoading}
        />
      </div>

      <Card className="px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start gap-2">
          <span className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            <ClipboardList size={12} /> Статусы КС2
          </span>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-1">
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
                          'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold leading-none tabular-nums',
                          active
                            ? 'bg-surface/80 text-accent'
                            : 'bg-surface-2/80 text-muted',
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
      </Card>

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
                  aria-label="Поиск по закрытиям"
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
                    ariaLabel="Дата от"
                    max={dateTo || undefined}
                    onChange={(value) => patchParam('dateFrom', value)}
                  />
                  <DatePicker
                    value={dateTo}
                    ariaLabel="Дата до"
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

              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Тип
                </span>
                <SegmentedControl
                  value={kindFilter}
                  options={[
                    { value: 'all', label: 'Все' },
                    { value: 'ks2', label: 'КС2' },
                    { value: 'upd', label: 'УПД' },
                  ]}
                  onChange={patchKind}
                  ariaLabel="Тип документа"
                  className="h-10 w-fit"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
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
                <TableSettingsControls
                  settings={tableSettings}
                  columns={CLOSING_COLUMN_ORDER}
                  columnLabels={CLOSING_COLUMN_LABELS}
                />
              </div>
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

        <div className="grid grid-cols-1 gap-2.5 border-b border-line bg-gradient-to-r from-surface-2/60 via-surface to-surface-2/40 px-4 py-3 sm:grid-cols-3 sm:px-5">
          <MultiSelect
            tile={{
              icon: MapPin,
              label: 'Объекты',
              tone: 'bg-info-soft text-info',
              value: relatedLoading ? '…' : formatNumber(objectsCount),
              hint: 'нажмите для фильтра',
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
              hint: 'нажмите для фильтра',
            }}
            options={contractorOptions}
            selected={selectedContractors}
            onChange={patchContractors}
            placeholder="Все подрядчики"
            searchPlaceholder="Поиск подрядчика…"
          />
          <MultiSelect
            tile={{
              icon: ClipboardList,
              label: 'Статусы КС2',
              tone: 'bg-warning-soft text-warning',
              value: relatedLoading ? '…' : formatNumber(statusStats.length),
              hint: 'нажмите для фильтра',
            }}
            options={statusStats.map((entry) => entry.status)}
            selected={selectedStatuses}
            onChange={patchStatuses}
            placeholder="Все статусы"
            searchPlaceholder="Поиск статуса…"
          />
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
            onOpenObjectCard={openObjectCard}
            onOpenContractorCard={openContractorCard}
            onToggleObject={toggleObject}
            onToggleContractor={toggleContractor}
            hiddenColumns={hiddenColumns}
            density={density}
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
