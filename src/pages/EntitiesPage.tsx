import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  MapPin,
  RotateCcw,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EntityDrawer } from '../components/contracts/EntityDrawer';
import { TableSettingsControls } from '../components/contracts/TableSettingsControls';
import { EntityCard } from '../components/entities/EntityCard';
import { EntitySummaryTable } from '../components/entities/EntitySummaryTable';
import { TableSwitchTile } from '../components/entities/TableSwitchTile';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Select, TextInput } from '../components/ui/Controls';
import { DatePicker } from '../components/ui/DatePicker';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { ExportActions } from '../components/ui/ExportActions';
import { FilterChip } from '../components/ui/FilterChip';
import { FilterField } from '../components/ui/FilterField';
import { Tooltip } from '../components/ui/Tooltip';
import { fetchOplatyCached } from '../data/source';
import { aggregateByEntity, filterContracts, type EntitySummaryRow } from '../data/selectors';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { useTableSettings } from '../hooks/useTableSettings';
import { loadCardUi, saveCardUi } from '../lib/cardUi';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { advanceShareByEntity, formatCostFilter } from '../lib/entityStats';
import { formatExportContext } from '../lib/exportShared';
import { defaultExportName, type ExportMeta, type ExportRequestOptions } from '../lib/excel';
import { formatDate, formatNumber } from '../lib/format';
import { buildReturnCardTarget, type ReturnCardTarget } from '../lib/returnCard';
import type { OplataRow } from '../types/qiurk';

const TOP_CARDS = 12;

const ENTITY_COLUMN_LABELS: Record<string, string> = {
  contracts: 'Договоров',
  cost: 'Сумма',
  paid: 'Оплачено',
  paidShare: '% оплат',
  advanceShare: '% авансов',
  closedSum: 'Закрыто',
  closureShare: '% закрытия',
  remainder: 'Дебиторка',
};
const ENTITY_COLUMNS = Object.keys(ENTITY_COLUMN_LABELS);
const ENTITY_DENSITY_KEY = 'qiurk.entities.table.density';
const ENTITY_HIDDEN_COLUMNS_KEY = 'qiurk.entities.table.hiddenColumns';







type CardSortKey = 'cost' | 'paid' | 'paidShare' | 'closedSum' | 'remainder' | 'advanceShare';

const CARD_SORT_OPTIONS: ReadonlyArray<{ value: CardSortKey; label: string }> = [
  { value: 'cost', label: 'Сумма договоров' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'paidShare', label: '% оплат' },
  { value: 'closedSum', label: 'Закрыто' },
  { value: 'remainder', label: 'Дебиторка' },
  { value: 'advanceShare', label: '% авансов' },
];

export function EntitiesPage() {
  usePageTitle('Объекты/подрядчики');
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const selectedObject = params.get('objectCard');
  const selectedContractor = params.get('contractorCard');
  const activeTableParam = params.get('table');
  const activeTable =
    activeTableParam === 'contractors' || activeTableParam === 'objects'
      ? activeTableParam
      : null;

  const toggleTable = (value: 'contractors' | 'objects') => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        if (activeTable === value) updated.delete('table');
        else updated.set('table', value);
        return updated;
      },
      { replace: true },
    );
  };
  const currentCardOpen = Boolean(selectedObject || selectedContractor);
  const cardDepth = (location.state as { cardDepth?: number } | null)?.cardDepth ?? 0;
  const stateReturnCard = (
    location.state as { returnToCard?: ReturnCardTarget } | null
  )?.returnToCard;
  const nextCardDepth = currentCardOpen ? Math.max(cardDepth, 1) + 1 : 1;
  const canGoBack = currentCardOpen && cardDepth > 1;
  const goBack = () => navigate(-1);

  const openObject = (name: string) => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        updated.set('objectCard', name);
        return updated;
      },
      { state: { cardDepth: nextCardDepth } },
    );
  };

  const closeObject = () => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        return updated;
      },
      { replace: true },
    );
  };

  const openContractor = (name: string) => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        updated.set('contractorCard', name);
        return updated;
      },
      { state: { cardDepth: nextCardDepth } },
    );
  };

  const closeContractor = () => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        return updated;
      },
      { replace: true },
    );
  };

  const openContract = (idA: number, idH: number) => {
    navigate(`/contracts?contract=${idA}&row=${idH}`, {
      state: { cardDepth: nextCardDepth },
    });
  };

  const openEntityContracts = (kind: 'contractor' | 'object', value: string) => {
    const key = kind === 'object' ? 'object' : 'contractor';
    navigate(`/contracts?${key}=${encodeURIComponent(value)}`, {
      state: { returnToCard: buildReturnCardTarget(kind, value) },
    });
  };

  const openEntityClosings = (kind: 'contractor' | 'object', value: string) => {
    const key = kind === 'object' ? 'object' : 'contractor';
    navigate(`/closings?${key}=${encodeURIComponent(value)}`, {
      state: { returnToCard: buildReturnCardTarget(kind, value) },
    });
  };

  const {
    contracts,
    summary,
    meta,
    contractsState,
    summaryState,
    summaryError,
    error,
    excludeCis,
    reload,
  } = useQiurkData();

  const baseContracts = useMemo(
    () => (excludeCis ? excludeCisObjects(contracts) : contracts),
    [contracts, excludeCis],
  );

  const objects = useMemo(
    () => (summary ? aggregateByEntity(baseContracts, 'object', summary) : []),
    [baseContracts, summary],
  );
  const contractors = useMemo(
    () => (summary ? aggregateByEntity(baseContracts, 'contractor', summary) : []),
    [baseContracts, summary],
  );

  const [oplatyRows, setOplatyRows] = useState<OplataRow[] | null>(null);
  useEffect(() => {
    let active = true;
    fetchOplatyCached()
      .then((rows) => {
        if (active) setOplatyRows(rows);
      })
      .catch(() => {
        if (active) setOplatyRows([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const advanceShareObjects = useMemo(
    () => advanceShareByEntity(baseContracts, oplatyRows, 'object'),
    [baseContracts, oplatyRows],
  );
  const advanceShareContractors = useMemo(
    () => advanceShareByEntity(baseContracts, oplatyRows, 'contractor'),
    [baseContracts, oplatyRows],
  );

  const [showAllObjects, setShowAllObjects] = useState(() =>
    loadCardUi<boolean>('entities:showAllObjects', false),
  );
  const [objectCardSort, setObjectCardSort] = useState<CardSortKey>(() =>
    loadCardUi<CardSortKey>('entities:objectCardSort', 'cost'),
  );
  const [contractorCardSort, setContractorCardSort] = useState<CardSortKey>(() =>
    loadCardUi<CardSortKey>('entities:contractorCardSort', 'cost'),
  );
  useEffect(() => {
    saveCardUi('entities:showAllObjects', showAllObjects);
  }, [showAllObjects]);
  useEffect(() => {
    saveCardUi('entities:objectCardSort', objectCardSort);
  }, [objectCardSort]);
  useEffect(() => {
    saveCardUi('entities:contractorCardSort', contractorCardSort);
  }, [contractorCardSort]);

  const sortCardRows = (
    rows: EntitySummaryRow[],
    key: CardSortKey,
    advanceMap: Map<string, number>,
  ) =>
    [...rows].sort((a, b) => {
      const valueA = key === 'advanceShare' ? (advanceMap.get(a.name) ?? 0) : a[key];
      const valueB = key === 'advanceShare' ? (advanceMap.get(b.name) ?? 0) : b[key];
      return valueB - valueA || a.name.localeCompare(b.name, 'ru');
    });

  const sortedObjects = useMemo(
    () => sortCardRows(objects, objectCardSort, advanceShareObjects),
    [objects, objectCardSort, advanceShareObjects],
  );
  const sortedContractors = useMemo(
    () => sortCardRows(contractors, contractorCardSort, advanceShareContractors),
    [contractors, contractorCardSort, advanceShareContractors],
  );
  const visibleObjects = showAllObjects
    ? sortedObjects
    : sortedObjects.slice(0, TOP_CARDS);
  const topContractors = sortedContractors.slice(0, TOP_CARDS);

  const openTableFromCards = (value: 'contractors' | 'objects') => {
    if (activeTable !== value) toggleTable(value);
    window.setTimeout(() => {
      document.getElementById('entities-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable)) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const searchValue = params.get('q') ?? '';
  const dateFrom = params.get('dateFrom') ?? '';
  const dateTo = params.get('dateTo') ?? '';
  const costMin = params.get('costFrom') ?? '';
  const costMax = params.get('costTo') ?? '';

  const patchFilterParam = (key: string, value: string) => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        if (value) updated.set(key, value);
        else updated.delete(key);
        return updated;
      },
      { replace: true },
    );
  };

  const resetTableFilters = () => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('q');
        updated.delete('dateFrom');
        updated.delete('dateTo');
        updated.delete('costFrom');
        updated.delete('costTo');
        return updated;
      },
      { replace: true },
    );
  };

  const activeFilterCount =
    (searchValue.trim() ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (costMin.trim() ? 1 : 0) +
    (costMax.trim() ? 1 : 0);



  const tableSettings = useTableSettings({
    densityKey: ENTITY_DENSITY_KEY,
    hiddenKey: ENTITY_HIDDEN_COLUMNS_KEY,
    columns: ENTITY_COLUMN_LABELS,
  });
  const { density, hiddenColumns } = tableSettings;

  const tableContracts = useMemo(() => {
    const from = params.get('costFrom') ?? '';
    const to = params.get('costTo') ?? '';
    const start = params.get('dateFrom') ?? '';
    const end = params.get('dateTo') ?? '';
    if (!start && !end && !from.trim() && !to.trim()) return baseContracts;
    return filterContracts(baseContracts, {
      search: '',
      objects: [],
      contractors: [],
      works: [],
      status: 'all',
      dateFrom: start,
      dateTo: end,
      costFrom: from,
      costTo: to,
    });
  }, [baseContracts, params]);

  const tableObjectsAll = useMemo(
    () => (summary ? aggregateByEntity(tableContracts, 'object', summary) : []),
    [tableContracts, summary],
  );
  const tableContractorsAll = useMemo(
    () => (summary ? aggregateByEntity(tableContracts, 'contractor', summary) : []),
    [tableContracts, summary],
  );

  const searchLower = searchValue.trim().toLowerCase();
  const tableObjects = useMemo(
    () =>
      searchLower
        ? tableObjectsAll.filter((row) => row.name.toLowerCase().includes(searchLower))
        : tableObjectsAll,
    [tableObjectsAll, searchLower],
  );
  const tableContractors = useMemo(
    () =>
      searchLower
        ? tableContractorsAll.filter((row) => row.name.toLowerCase().includes(searchLower))
        : tableContractorsAll,
    [tableContractorsAll, searchLower],
  );

  const tableAdvanceObjects = useMemo(
    () => advanceShareByEntity(tableContracts, oplatyRows, 'object'),
    [tableContracts, oplatyRows],
  );
  const tableAdvanceContractors = useMemo(
    () => advanceShareByEntity(tableContracts, oplatyRows, 'contractor'),
    [tableContracts, oplatyRows],
  );

  const loading = contractsState === 'loading' || summaryState === 'loading';

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Объекты/подрядчики" />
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

  if (summaryState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Объекты/подрядчики" />
        <ErrorNotice
          title="Не удалось загрузить агрегаты"
          description={summaryError ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  const buildExportMeta = (options: ExportRequestOptions): ExportMeta => {
    const isContractors = activeTable === 'contractors';
    const title = isContractors ? 'Реестр подрядчиков' : 'Реестр объектов';
    const note = excludeCis ? 'Города CIS исключены из выгрузки' : undefined;
    const source =
      options.scope === 'all'
        ? isContractors
          ? contractors
          : objects
        : isContractors
          ? tableContractors
          : tableObjects;
    const contractsTotal = source.reduce((sum, row) => sum + row.contracts, 0);
    const stats = [
      {
        label: isContractors ? 'Подрядчиков, шт.' : 'Объектов, шт.',
        value: formatNumber(source.length),
      },
      { label: 'Договоров, шт.', value: formatNumber(contractsTotal) },
    ];
    const context = [
      formatExportContext(
        isContractors ? 'Подрядчики' : 'Объекты',
        source.map((row) => row.name),
      ),
    ].filter((value): value is string => Boolean(value));
    if (options.scope === 'all') {
      return {
        title,
        subtitle: isContractors
          ? 'Все подрядчики (без фильтров)'
          : 'Все объекты (без фильтров)',
        sourceDate: meta?.exportedAt,
        note,
        stats,
        context,
      };
    }
    const applied: string[] = [];
    if (searchValue.trim()) applied.push(`Поиск: «${searchValue.trim()}»`);
    if (dateFrom || dateTo) {
      applied.push(
        `Период: ${dateFrom ? formatDate(dateFrom) : '…'} — ${dateTo ? formatDate(dateTo) : '…'}`,
      );
    }
    if (costMin.trim() || costMax.trim()) {
      applied.push(
        `Стоимость: ${costMin.trim() ? `от ${formatCostFilter(costMin)}` : ''}${
          costMax.trim() ? ` до ${formatCostFilter(costMax)}` : ''
        }`.trim(),
      );
    }
    return {
      title,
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
        title="Объекты/подрядчики"
        actions={
          stateReturnCard ? (
            <Tooltip content={stateReturnCard.title}>
              <Button
                size="sm"
                onClick={() => navigate(stateReturnCard.to)}
                aria-label={stateReturnCard.title}
                className="border-accent/35 bg-accent-soft/60 text-accent hover:border-accent/55 hover:bg-accent-soft"
              >
                <ArrowLeft size={14} />
                {stateReturnCard.label}
              </Button>
            </Tooltip>
          ) : null
        }
      />

      {loading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <Skeleton className="h-[78px] w-full sm:h-[93px]" />
            <Skeleton className="h-[78px] w-full sm:h-[93px]" />
          </div>
          <Skeleton className="h-7 w-48" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-52 w-full" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <TableSwitchTile
              label="Подрядчики"
              value={contractors.length}
              icon={Users}
              tone="bg-success-soft text-success"
              active={activeTable === 'contractors'}
              onClick={() => toggleTable('contractors')}
            />
            <TableSwitchTile
              label="Объекты"
              value={objects.length}
              icon={MapPin}
              tone="bg-info-soft text-info"
              active={activeTable === 'objects'}
              onClick={() => toggleTable('objects')}
            />
          </div>

          {activeTable ? (
            <div id="entities-table" className="scroll-mt-4">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-line">
                  <CardTitle>
                    {activeTable === 'contractors' ? 'Подрядчики' : 'Объекты / города'}
                  </CardTitle>
                  <div className="flex shrink-0 items-center gap-2">
                    <ExportActions
                      defaultFileName={defaultExportName(
                        activeTable === 'contractors' ? 'Подрядчики' : 'Объекты',
                      )}
                      availableScopes={['filtered', 'all']}
                      getMeta={buildExportMeta}
                      getSheets={({ scope }) => {
                        const isContractors = activeTable === 'contractors';
                        const rows =
                          scope === 'all'
                            ? isContractors
                              ? contractors
                              : objects
                            : isContractors
                              ? tableContractors
                              : tableObjects;
                        const advance =
                          scope === 'all'
                            ? isContractors
                              ? advanceShareContractors
                              : advanceShareObjects
                            : isContractors
                              ? tableAdvanceContractors
                              : tableAdvanceObjects;
                        return [
                          {
                            name: isContractors ? 'Подрядчики' : 'Объекты',
                            countLabel: isContractors ? 'Подрядчиков' : 'Объектов',
                            columns: [
                              {
                                header: isContractors ? 'Подрядчик' : 'Объект',
                                frozen: true,
                                defaultSelected: true,
                                noWrap: true,
                              },
                              {
                                header: 'Договоров',
                                format: 'integer',
                                defaultSelected: !hiddenColumns.has('contracts'),
                              },
                              {
                                header: 'Сумма',
                                format: 'money',
                                defaultSelected: !hiddenColumns.has('cost'),
                              },
                              {
                                header: 'Оплачено',
                                format: 'money',
                                defaultSelected: !hiddenColumns.has('paid'),
                              },
                              {
                                header: '% оплат',
                                format: 'percent',
                                defaultSelected: !hiddenColumns.has('paidShare'),
                              },
                              {
                                header: '% авансов',
                                format: 'percent',
                                defaultSelected: !hiddenColumns.has('advanceShare'),
                              },
                              {
                                header: 'Закрыто',
                                format: 'money',
                                defaultSelected: !hiddenColumns.has('closedSum'),
                              },
                              {
                                header: '% закрытия',
                                format: 'percent',
                                defaultSelected: !hiddenColumns.has('closureShare'),
                              },
                              {
                                header: 'Дебиторка',
                                format: 'money',
                                defaultSelected: !hiddenColumns.has('remainder'),
                              },
                            ],
                            rows: rows.map((row) => [
                              row.name,
                              row.contracts,
                              row.cost,
                              row.paid,
                              row.paidShare,
                              advance.get(row.name) ?? 0,
                              row.closedSum,
                              row.closureShare,
                              row.remainder,
                            ]),
                          },
                        ];
                      }}
                    />
                    {activeTable === 'contractors' ? (
                      <Users size={16} className="text-muted" />
                    ) : (
                      <Building2 size={16} className="text-muted" />
                    )}
                  </div>
                </CardHeader>

                <div className="border-b border-line bg-gradient-to-b from-surface-2/45 via-surface to-surface px-4 py-3 sm:px-5">
                  <div className="flex flex-col gap-2.5">
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,1.2fr)_minmax(260px,0.9fr)_minmax(240px,0.8fr)_auto] lg:items-end">
                      <FilterField label="Поиск" icon={Search}>
                        <TextInput
                          ref={searchRef}
                          type="search"
                          aria-label="Поиск по объектам и подрядчикам"
                          icon={<Search size={16} />}
                          placeholder=""
                          value={searchValue}
                          onChange={(event) => patchFilterParam('q', event.target.value)}
                          trailing={
                            searchValue ? (
                              <button
                                type="button"
                                aria-label="Очистить поиск"
                                onClick={() => patchFilterParam('q', '')}
                                className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                              >
                                <X size={14} />
                              </button>
                            ) : (
                              <kbd className="pointer-events-none rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                                /
                              </kbd>
                            )
                          }
                        />
                      </FilterField>

                      <FilterField label="Период" icon={CalendarDays}>
                        <div className="grid grid-cols-2 gap-2">
                          <DatePicker
                            value={dateFrom}
                            ariaLabel="Дата от"
                            max={dateTo || undefined}
                            onChange={(value) => patchFilterParam('dateFrom', value)}
                          />
                          <DatePicker
                            value={dateTo}
                            ariaLabel="Дата до"
                            min={dateFrom || undefined}
                            onChange={(value) => patchFilterParam('dateTo', value)}
                          />
                        </div>
                      </FilterField>

                      <FilterField label="Стоимость" icon={Wallet}>
                        <div className="grid grid-cols-2 gap-2">
                          <TextInput
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            placeholder="от"
                            value={costMin}
                            onChange={(event) => patchFilterParam('costFrom', event.target.value)}
                          />
                          <TextInput
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            placeholder="до"
                            value={costMax}
                            onChange={(event) => patchFilterParam('costTo', event.target.value)}
                          />
                        </div>
                      </FilterField>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          onClick={resetTableFilters}
                          disabled={activeFilterCount === 0}
                          className={cn(
                            'h-10 rounded-xl border-line-strong bg-surface px-3.5 text-[13px] shadow-sm transition-all',
                            activeFilterCount > 0 &&
                              'border-accent/40 bg-accent-soft/50 text-accent hover:-translate-y-px hover:shadow-card',
                          )}
                        >
                          <RotateCcw size={15} />
                          Сбросить
                          {activeFilterCount > 0 ? (
                            <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-4 text-on-accent">
                              {activeFilterCount}
                            </span>
                          ) : null}
                        </Button>
                        <TableSettingsControls
                          settings={tableSettings}
                          columns={ENTITY_COLUMNS}
                          columnLabels={ENTITY_COLUMN_LABELS}
                        />
                      </div>
                    </div>

                    {activeFilterCount > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
                        <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                          Применено
                        </span>
                        {searchValue.trim() ? (
                          <FilterChip
                            label={`Поиск: «${searchValue.trim()}»`}
                            onRemove={() => patchFilterParam('q', '')}
                          />
                        ) : null}
                        {dateFrom ? (
                          <FilterChip
                            label={`Дата от: ${formatDate(dateFrom)}`}
                            onRemove={() => patchFilterParam('dateFrom', '')}
                          />
                        ) : null}
                        {dateTo ? (
                          <FilterChip
                            label={`Дата до: ${formatDate(dateTo)}`}
                            onRemove={() => patchFilterParam('dateTo', '')}
                          />
                        ) : null}
                        {costMin.trim() ? (
                          <FilterChip
                            label={`Стоимость от: ${formatCostFilter(costMin)}`}
                            onRemove={() => patchFilterParam('costFrom', '')}
                          />
                        ) : null}
                        {costMax.trim() ? (
                          <FilterChip
                            label={`Стоимость до: ${formatCostFilter(costMax)}`}
                            onRemove={() => patchFilterParam('costTo', '')}
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                {activeTable === 'contractors' ? (
                  <EntitySummaryTable
                    rows={tableContractors}
                    kind="contractor"
                    onOpenContractor={openContractor}
                    advanceShare={tableAdvanceContractors}
                    hiddenColumns={hiddenColumns}
                    density={density}
                  />
                ) : (
                  <EntitySummaryTable
                    rows={tableObjects}
                    kind="object"
                    onOpenObject={openObject}
                    advanceShare={tableAdvanceObjects}
                    hiddenColumns={hiddenColumns}
                    density={density}
                  />
                )}
              </Card>
            </div>
          ) : null}

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin size={16} className="text-accent" />
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Карточки объектов / городов
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Сортировка карточек объектов"
                  value={objectCardSort}
                  onChange={(event) => setObjectCardSort(event.target.value as CardSortKey)}
                  className="h-8 w-auto min-w-[170px] rounded-lg text-[11px]"
                >
                  {CARD_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                {sortedObjects.length > TOP_CARDS ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowAllObjects((value) => !value)}
                  >
                    {showAllObjects
                      ? 'Свернуть'
                      : `Показать все (${formatNumber(sortedObjects.length)})`}
                  </Button>
                ) : null}
              </div>
            </div>
            {sortedObjects.length === 0 ? (
              <Card className="p-5">
                <EmptyState title="Нет объектов для отображения" />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {visibleObjects.map((row) => (
                  <EntityCard key={row.name} row={row} kind="object" onOpen={openObject} />
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-accent" />
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
                  Карточки подрядчиков
                </h2>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted">
                  топ-{TOP_CARDS}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Сортировка карточек подрядчиков"
                  value={contractorCardSort}
                  onChange={(event) => setContractorCardSort(event.target.value as CardSortKey)}
                  className="h-8 w-auto min-w-[170px] rounded-lg text-[11px]"
                >
                  {CARD_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                {sortedContractors.length > TOP_CARDS ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openTableFromCards('contractors')}
                  >
                    Все подрядчики в таблице
                  </Button>
                ) : null}
              </div>
            </div>
            {topContractors.length === 0 ? (
              <Card className="p-5">
                <EmptyState title="Нет подрядчиков для отображения" />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {topContractors.map((row) => (
                  <EntityCard
                    key={row.name}
                    row={row}
                    kind="contractor"
                    onOpen={openContractor}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <EntityDrawer
        key={selectedObject ? `object:${selectedObject}` : 'object:none'}
        kind="object"
        name={selectedObject}
        onClose={closeObject}
        onBack={canGoBack ? goBack : undefined}
        onOpenContract={openContract}
        onOpenEntity={openContractor}
        onOpenContracts={openEntityContracts}
        onOpenClosings={openEntityClosings}
      />
      <EntityDrawer
        key={selectedContractor ? `contractor:${selectedContractor}` : 'contractor:none'}
        kind="contractor"
        name={selectedContractor}
        onClose={closeContractor}
        onBack={canGoBack ? goBack : undefined}
        onOpenContract={openContract}
        onOpenEntity={openObject}
        onOpenContracts={openEntityContracts}
        onOpenClosings={openEntityClosings}
      />
    </div>
  );
}



