import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Banknote, MapPin, RotateCcw, Search, Users, X } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { TextInput } from '../components/ui/Controls';
import { ExportActions } from '../components/ui/ExportActions';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { FilterChip } from '../components/ui/FilterChip';
import { MultiSelect } from '../components/ui/MultiSelect';
import { SortableTh } from '../components/ui/SortableTh';
import { StatCard } from '../components/ui/StatCard';
import { Tooltip } from '../components/ui/Tooltip';
import { PageHeader } from '../components/layout/PageHeader';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { collectExportContext } from '../lib/exportShared';
import { defaultExportName, type ExportMeta, type ExportRequestOptions } from '../lib/excel';
import { formatDate, formatMoney, formatMoneyCompact, formatNumber } from '../lib/format';
import { errorMessage, fetchOplatyCached } from '../data/source';
import { useSortState, type SortState } from '../lib/sort';
import type { OplataRow } from '../types/qiurk';

type PaymentSortKey = 'date' | 'amount' | 'purpose' | 'status' | 'contractor' | 'object';

interface UnlinkedRow {
  key: string;
  date: string;
  amount: number | null;
  purpose: string;
  status: string;
  contractor: string;
  object: string;
  search: string;
}

const thClass =
  'sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle text-[12px] text-ink-soft';

function toUnlinkedRow(row: OplataRow, index: number): UnlinkedRow {
  return {
    key: `payment-${index}-${row.date}-${row.amount ?? 0}`,
    date: row.date,
    amount: row.amount,
    purpose: row.purpose,
    status: row.status,
    contractor: row.contractor,
    object: row.object,
    search: `${row.date} ${row.purpose} ${row.status} ${row.contractor} ${row.object}`.toLowerCase(),
  };
}

function sortUnlinkedRows(
  rows: readonly UnlinkedRow[],
  sortState: { key: PaymentSortKey; desc: boolean },
): UnlinkedRow[] {
  const nextRows = [...rows];
  const { key, desc } = sortState;
  nextRows.sort((a, b) => {
    let diff: number;
    if (key === 'amount') {
      diff = (a.amount ?? 0) - (b.amount ?? 0);
    } else if (key === 'date') {
      diff = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    } else {
      const valueA = a[key] ?? '';
      const valueB = b[key] ?? '';
      diff = valueA.localeCompare(valueB, 'ru', { numeric: true });
    }
    return desc ? -diff : diff;
  });
  return nextRows;
}

interface UnlinkedTableProps {
  rows: UnlinkedRow[];
  sort: SortState<PaymentSortKey>;
  onSort: (key: PaymentSortKey) => void;
  selectedObjects: string[];
  selectedContractors: string[];
  onToggleObject: (value: string) => void;
  onToggleContractor: (value: string) => void;
}

function UnlinkedPaymentsTable({
  rows,
  sort,
  onSort,
  selectedObjects,
  selectedContractors,
  onToggleObject,
  onToggleContractor,
}: UnlinkedTableProps) {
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
      aria-label="Платежи вне договоров"
      tabIndex={0}
      className="table-scroll h-[min(64vh,720px)] min-h-[380px] overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/30"
    >
      <table className="w-full min-w-[940px] table-fixed border-separate border-spacing-0 text-[12px]">
        <colgroup>
          <col style={{ width: 96 }} />
          <col style={{ width: 150 }} />
          <col style={{ width: 270 }} />
          <col style={{ width: 260 }} />
          <col style={{ width: 164 }} />
        </colgroup>
        <thead>
          <tr>
            <SortableTh label="Дата" sortKey="date" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Сумма" sortKey="amount" sort={sort} onSort={onSort} className={thClass} alignRight />
            <SortableTh label="Назначение" sortKey="purpose" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Подрядчик" sortKey="contractor" sort={sort} onSort={onSort} className={thClass} />
            <SortableTh label="Объект" sortKey="object" sort={sort} onSort={onSort} className={thClass} />
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 ? (
            <tr aria-hidden>
              <td colSpan={5} className="h-0 p-0" style={{ height: paddingTop }} />
            </tr>
          ) : null}

          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            const objectActive = selectedObjects.includes(row.object);
            const contractorActive = selectedContractors.includes(row.contractor);

            return (
              <tr
                key={row.key}
                style={{ height: rowHeight }}
                className="transition-colors hover:bg-accent-soft/35"
              >
                <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>
                  {formatDate(row.date)}
                </td>
                <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                  {formatMoney(row.amount)}
                </td>
                <td className={tdClass}>
                  <div className="w-full truncate">{row.purpose || '—'}</div>
                </td>
                <td className={tdClass}>
                  <Tooltip
                    content={
                      contractorActive
                        ? `Снять фильтр по подрядчику: ${row.contractor}`
                        : `Фильтровать по подрядчику: ${row.contractor}`
                    }
                  >
                    <button
                      type="button"
                      aria-pressed={contractorActive}
                      onClick={() => onToggleContractor(row.contractor)}
                      className={cn(
                        'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                        contractorActive ? 'text-accent' : 'text-ink-soft',
                      )}
                    >
                      {contractorActive ? (
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                      ) : null}
                      <span className="truncate">{row.contractor || '—'}</span>
                    </button>
                  </Tooltip>
                </td>
                <td className={tdClass}>
                  <Tooltip
                    content={
                      objectActive
                        ? `Снять фильтр по объекту: ${row.object}`
                        : `Фильтровать по объекту: ${row.object}`
                    }
                  >
                    <button
                      type="button"
                      aria-pressed={objectActive}
                      onClick={() => onToggleObject(row.object)}
                      className={cn(
                        'inline-flex w-full items-center gap-1.5 truncate text-left transition-colors hover:text-accent',
                        objectActive ? 'text-accent' : 'text-ink-soft',
                      )}
                    >
                      {objectActive ? (
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                      ) : null}
                      <span className="truncate">{row.object || '—'}</span>
                    </button>
                  </Tooltip>
                </td>
              </tr>
            );
          })}

          {paddingBottom > 0 ? (
            <tr aria-hidden>
              <td colSpan={6} className="h-0 p-0" style={{ height: paddingBottom }} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function UnlinkedPaymentsPage() {
  usePageTitle('Платежи вне реестра договоров');

  const [params, setParams] = useSearchParams();
  const {
    contracts,
    contractsState,
    error: contractsError,
    related,
    meta,
    relatedState,
    relatedError,
    excludeCis,
    ensureRelated,
    reload,
  } = useQiurkData();

  const [localOplaty, setLocalOplaty] = useState<OplataRow[] | null>(null);
  const [localState, setLocalState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    relatedState === 'idle' ? 'loading' : 'idle',
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [localReloadToken, setLocalReloadToken] = useState(0);

  useEffect(() => {
    if (relatedState !== 'idle') return;
    let active = true;
    fetchOplatyCached()
      .then((rows) => {
        if (!active) return;
        setLocalOplaty(rows);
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
  const effectiveError = providerHasRelated ? relatedError : localError;
  const oplatyRows = providerHasRelated ? related.oplaty : localOplaty;

  const retry = () => {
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
      purposes: parsed.getAll('purpose').filter(Boolean),
      query: parsed.get('q') ?? '',
    };
  }, [searchKey]);
  const {
    objects: selectedObjects,
    contractors: selectedContractors,
    purposes: selectedPurposes,
    query,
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
      { replace: true },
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

  const registryIds = useMemo(
    () => new Set(contracts.map((row) => row.idA).filter((id): id is number => id !== null)),
    [contracts],
  );

  const unlinked = useMemo<UnlinkedRow[]>(() => {
    if (effectiveState !== 'ready' || !oplatyRows || contractsState !== 'ready') return [];
    let rows = oplatyRows.filter(
      (row) => row.idA === null || !registryIds.has(row.idA),
    );
    if (excludeCis) rows = excludeCisObjects(rows);
    return rows.map(toUnlinkedRow);
  }, [oplatyRows, effectiveState, contractsState, registryIds, excludeCis]);

  const contractorOptions = useMemo(
    () =>
      [...new Set(unlinked.map((row) => row.contractor).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [unlinked],
  );
  const objectOptions = useMemo(
    () =>
      [...new Set(unlinked.map((row) => row.object).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [unlinked],
  );
  const purposeOptions = useMemo(
    () =>
      [...new Set(unlinked.map((row) => row.purpose).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [unlinked],
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return unlinked.filter((row) => {
      if (selectedObjects.length > 0 && !selectedObjects.includes(row.object)) return false;
      if (selectedContractors.length > 0 && !selectedContractors.includes(row.contractor)) {
        return false;
      }
      if (selectedPurposes.length > 0 && !selectedPurposes.includes(row.purpose)) return false;
      if (q && !row.search.includes(q)) return false;
      return true;
    });
  }, [unlinked, searchTerm, selectedObjects, selectedContractors, selectedPurposes]);

  const sort = useSortState<PaymentSortKey>('date', true);
  const sorted = useMemo(() => sortUnlinkedRows(filtered, sort.sort), [filtered, sort.sort]);
  const sortedAll = useMemo(() => sortUnlinkedRows(unlinked, sort.sort), [unlinked, sort.sort]);

  const stats = useMemo(() => {
    let totalSum = 0;
    const contractors = new Set<string>();
    const objects = new Set<string>();
    for (const row of filtered) {
      totalSum += row.amount ?? 0;
      if (row.contractor) contractors.add(row.contractor);
      if (row.object) objects.add(row.object);
    }
    return { totalSum, contractors: contractors.size, objects: objects.size };
  }, [filtered]);

  const activeFiltersCount =
    selectedObjects.length +
    selectedContractors.length +
    selectedPurposes.length +
    (searchTerm.trim() ? 1 : 0);

  const patchList = (param: string, values: string[]) =>
    updateParams((next) => {
      next.delete(param);
      for (const value of values) next.append(param, value);
    });

  const toggleValue = (param: string, values: string[], value: string) =>
    patchList(
      param,
      values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
    );

  const reset = () => {
    setSearch('');
    setSearchTerm('');
    updateParams((next) => {
      next.delete('object');
      next.delete('contractor');
      next.delete('purpose');
      next.delete('q');
    });
  };

  const loading =
    effectiveState === 'idle' ||
    effectiveState === 'loading' ||
    contractsState === 'loading';

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Реестр"
          title="Платежи вне реестра договоров"
          description="Платежи из реестра оплат по договорам, которые отсутствуют в реестре. Раздел содержит не относящиеся к стройке платежи 2025 года и допущенные ошибки по реквизитам договоров стройки."
        />
        <ErrorNotice
          title="Данные договоров недоступны"
          description={contractsError ?? undefined}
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
        <PageHeader
          eyebrow="Реестр"
          title="Платежи вне реестра договоров"
          description="Платежи из реестра оплат по договорам, которые отсутствуют в реестре. Раздел содержит не относящиеся к стройке платежи 2025 года и допущенные ошибки по реквизитам договоров стройки."
        />
        <ErrorNotice
          title="Данные оплат недоступны"
          description={effectiveError ?? undefined}
          action={
            <Button size="sm" onClick={retry}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  const buildExportMeta = (options: ExportRequestOptions): ExportMeta => {
    const note = excludeCis ? 'Города CIS исключены из выгрузки' : undefined;
    const source = options.scope === 'all' ? unlinked : filtered;
    const contractorsSet = new Set<string>();
    const objectsSet = new Set<string>();
    for (const row of source) {
      if (row.contractor) contractorsSet.add(row.contractor);
      if (row.object) objectsSet.add(row.object);
    }
    const stats = [
      { label: 'Платежей, шт.', value: formatNumber(source.length) },
      { label: 'Подрядчиков, шт.', value: formatNumber(contractorsSet.size) },
      { label: 'Объектов, шт.', value: formatNumber(objectsSet.size) },
    ];
    const context = collectExportContext(source);
    if (options.scope === 'all') {
      return {
        title: 'Платежи вне реестра договоров',
        subtitle: 'Все платежи (без фильтров)',
        sourceDate: meta?.exportedAt,
        note,
        stats,
        context,
      };
    }
    const applied: string[] = [];
    if (searchTerm.trim()) applied.push(`Поиск: «${searchTerm.trim()}»`);
    if (selectedObjects.length > 0) applied.push(`Объект: ${selectedObjects.join(', ')}`);
    if (selectedContractors.length > 0) {
      applied.push(`Подрядчик: ${selectedContractors.join(', ')}`);
    }
    if (selectedPurposes.length > 0) applied.push(`Назначение: ${selectedPurposes.join(', ')}`);
    return {
      title: 'Платежи вне реестра договоров',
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
        eyebrow="Реестр"
        title="Платежи вне реестра договоров"
        description="Платежи из реестра оплат по договорам, которые отсутствуют в реестре. Раздел содержит не относящиеся к стройке платежи 2025 года и допущенные ошибки по реквизитам договоров стройки."
        actions={
          <>
            <Badge tone="accent" className="h-7 px-3 text-[12px]">
              {formatNumber(filtered.length)} платежей
            </Badge>
            <ExportActions
              defaultFileName={defaultExportName('Платежи_вне_реестра')}
              disabled={loading}
              availableScopes={['filtered', 'all']}
              getMeta={buildExportMeta}
              getSheets={({ scope }) => [
                {
                  name: 'Платежи вне реестра',
                  countLabel: 'Платежей',
                  columns: [
                    { header: 'Дата', format: 'date' },
                    { header: 'Сумма', format: 'money' },
                    { header: 'Назначение' },
                    { header: 'Подрядчик' },
                    { header: 'Объект', noWrap: true },
                  ],
                  rows: (scope === 'all' ? sortedAll : sorted).map((row) => [
                    row.date,
                    row.amount,
                    row.purpose,
                    row.contractor,
                    row.object,
                  ]),
                },
              ]}
            />
          </>
        }
      />

      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-3">
        <StatCard
          label="Сумма"
          value={formatMoneyCompact(stats.totalSum)}
          valueTitle={formatMoney(stats.totalSum)}
          hint={loading ? '…' : `${formatNumber(filtered.length)} платежей`}
          icon={Banknote}
          tone="accent"
          loading={loading}
        />
        <MultiSelect
          tile={{
            icon: Users,
            label: 'Подрядчики',
            tone: 'bg-success-soft text-success',
            value: loading ? '…' : formatNumber(stats.contractors),
            hint: 'нажмите для фильтра',
          }}
          options={contractorOptions}
          selected={selectedContractors}
          onChange={(values) => patchList('contractor', values)}
          placeholder="Все подрядчики"
          searchPlaceholder="Поиск подрядчика…"
        />
        <MultiSelect
          tile={{
            icon: MapPin,
            label: 'Объекты',
            tone: 'bg-info-soft text-info',
            value: loading ? '…' : formatNumber(stats.objects),
            hint: 'нажмите для фильтра',
          }}
          options={objectOptions}
          selected={selectedObjects}
          onChange={(values) => patchList('object', values)}
          placeholder="Все объекты"
          searchPlaceholder="Поиск объекта…"
        />
      </div>

      <CardContainer
        loading={loading}
        filteredCount={filtered.length}
        totalCount={unlinked.length}
        activeFiltersCount={activeFiltersCount}
        search={search}
        setSearch={setSearch}
        purposeOptions={purposeOptions}
        selectedObjects={selectedObjects}
        selectedContractors={selectedContractors}
        selectedPurposes={selectedPurposes}
        patchList={patchList}
        toggleValue={toggleValue}
        reset={reset}
      >
        {sorted.length === 0 ? (
          <EmptyState
            title="Платежей не найдено"
            description="Измените фильтры или сбросьте их — в реестре есть платежи без idA по другим объектам и подрядчикам."
          />
        ) : (
          <UnlinkedPaymentsTable
            rows={sorted}
            sort={sort.sort}
            onSort={sort.toggle}
            selectedObjects={selectedObjects}
            selectedContractors={selectedContractors}
            onToggleObject={(value) => toggleValue('object', selectedObjects, value)}
            onToggleContractor={(value) =>
              toggleValue('contractor', selectedContractors, value)
            }
          />
        )}
      </CardContainer>
    </div>
  );
}

function CardContainer({
  loading,
  filteredCount,
  totalCount,
  activeFiltersCount,
  search,
  setSearch,
  purposeOptions,
  selectedObjects,
  selectedContractors,
  selectedPurposes,
  patchList,
  toggleValue,
  reset,
  children,
}: {
  loading: boolean;
  filteredCount: number;
  totalCount: number;
  activeFiltersCount: number;
  search: string;
  setSearch: (value: string) => void;
  purposeOptions: string[];
  selectedObjects: string[];
  selectedContractors: string[];
  selectedPurposes: string[];
  patchList: (param: string, values: string[]) => void;
  toggleValue: (param: string, values: string[], value: string) => void;
  reset: () => void;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="border-b border-line bg-gradient-to-b from-surface-2/45 via-surface to-surface px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(240px,1.4fr)_minmax(200px,0.8fr)_auto] lg:items-end">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                <Search size={12} /> Поиск
              </span>
              <TextInput
                type="search"
                aria-label="Поиск по платежам вне реестра"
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

            <FilterSelect
              label="Назначение"
              placeholder="Все назначения"
              searchPlaceholder="Поиск назначения…"
              options={purposeOptions}
              selected={selectedPurposes}
              onChange={(values) => patchList('purpose', values)}
            />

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
                  onRemove={() => toggleValue('object', selectedObjects, value)}
                />
              ))}
              {selectedContractors.map((value) => (
                <FilterChip
                  key={`contractor:${value}`}
                  label={`Подрядчик: ${value}`}
                  onRemove={() => toggleValue('contractor', selectedContractors, value)}
                />
              ))}
              {selectedPurposes.map((value) => (
                <FilterChip
                  key={`purpose:${value}`}
                  label={`Назначение: ${value}`}
                  onRemove={() => toggleValue('purpose', selectedPurposes, value)}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : (
        children
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2/35 px-4 py-2.5 text-[11px] text-muted sm:px-5">
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold tabular-nums text-ink">
            {formatNumber(filteredCount)}
          </span>
          платежей из {formatNumber(totalCount)}
        </span>
        <span className="hidden md:inline">
          Клик по названию подрядчика или объекта — фильтр
        </span>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  placeholder,
  searchPlaceholder,
  options,
  selected,
  onChange,
}: {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </span>
      <MultiSelect
        options={options}
        selected={selected}
        onChange={onChange}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
      />
    </div>
  );
}


