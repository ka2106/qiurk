import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { ContractDrawer } from '../components/contracts/ContractDrawer';
import { ContractsTable } from '../components/contracts/ContractsTable';
import { EntityDrawer } from '../components/contracts/EntityDrawer';
import { FiltersBar } from '../components/contracts/FiltersBar';
import { KpiGrid } from '../components/contracts/KpiGrid';
import { TableStats } from '../components/contracts/TableStats';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ExportActions } from '../components/ui/ExportActions';
import { ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { Tooltip } from '../components/ui/Tooltip';
import {
  computeKpiFromSummary,
  countByStatus,
  EMPTY_KPI,
  filterContracts,
  isPricedContract,
  summarizeTableRows,
  uniqueValues,
} from '../data/selectors';
import { useContractsFilters } from '../hooks/useContractsFilters';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { useTableSettings } from '../hooks/useTableSettings';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { formatCostFilter } from '../lib/entityStats';
import { collectExportContext } from '../lib/exportShared';
import { defaultExportName, type ExportMeta, type ExportRequestOptions } from '../lib/excel';
import { formatDate, formatNumber } from '../lib/format';
import { extractLinks, stripLinks } from '../lib/links';
import { buildReturnCardTarget, type ReturnCardTarget } from '../lib/returnCard';
import { STATUS_FILTER_LABELS } from '../lib/status';

function parseId(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function ContractsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Реестр"
        title="Договоры"
        description="Загружаем реестр договоров и связанные документы."
      />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className={cn(
              'flex h-full items-start gap-2 rounded-card border border-line bg-surface p-2.5 shadow-card sm:gap-3 sm:p-3.5 lg:p-4',
              index === 4 && 'col-span-2 sm:col-span-1',
            )}
          >
            <Skeleton className="size-7 shrink-0 rounded-lg sm:size-9 sm:rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-3 w-16 sm:h-3.5 sm:w-20" />
              <Skeleton className="mt-2 h-4 w-20 sm:h-5 sm:w-24" />
              <Skeleton className="mt-2 h-3 w-24 sm:w-28" />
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

export function ContractsPage() {
  usePageTitle('Договоры');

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
  const { filters, patch, reset, params, setParams } = useContractsFilters();
  const tableSettings = useTableSettings();

  const baseContracts = useMemo(
    () => (excludeCis ? excludeCisObjects(contracts) : contracts),
    [contracts, excludeCis],
  );

  const [search, setSearch] = useState(filters.search);
  const [searchTerm, setSearchTerm] = useState(filters.search);
  const [syncedSearch, setSyncedSearch] = useState(filters.search);

  // Внешнее изменение URL (навигация назад, сброс, ссылка) подтягиваем в поле ввода.
  if (filters.search !== syncedSearch) {
    setSyncedSearch(filters.search);
    setSearch(filters.search);
    setSearchTerm(filters.search);
  }

  useEffect(() => {
    if (search === searchTerm) return;

    const timer = window.setTimeout(() => setSearchTerm(search), 300);
    return () => window.clearTimeout(timer);
  }, [search, searchTerm]);

  useEffect(() => {
    if (searchTerm !== filters.search) patch({ search: searchTerm });
  }, [searchTerm, filters.search, patch]);

  const { objects, contractors, works, status, dateFrom, dateTo, costFrom, costTo } = filters;

  const filtered = useMemo(
    () =>
      filterContracts(baseContracts, {
        search: searchTerm,
        objects,
        contractors,
        works,
        status,
        dateFrom,
        dateTo,
        costFrom,
        costTo,
      }),
    [baseContracts, searchTerm, objects, contractors, works, status, dateFrom, dateTo, costFrom, costTo],
  );

  const kpi = useMemo(
    () => (summary ? computeKpiFromSummary(filtered, summary) : EMPTY_KPI),
    [filtered, summary],
  );

  const tableStats = useMemo(() => summarizeTableRows(filtered), [filtered]);

  const pricedContracts = useMemo(() => baseContracts.filter(isPricedContract), [baseContracts]);

  const statusBase = useMemo(
    () =>
      filterContracts(baseContracts, {
        search: searchTerm,
        objects,
        contractors,
        works,
        status: 'all',
        dateFrom,
        dateTo,
        costFrom,
        costTo,
      }),
    [
      baseContracts,
      searchTerm,
      objects,
      contractors,
      works,
      dateFrom,
      dateTo,
      costFrom,
      costTo,
    ],
  );
  const statusCounts = useMemo(() => countByStatus(statusBase), [statusBase]);

  const objectOptions = useMemo(() => uniqueValues(pricedContracts, 'object'), [pricedContracts]);
  const contractorOptions = useMemo(
    () => uniqueValues(pricedContracts, 'contractor'),
    [pricedContracts],
  );
  const workOptions = useMemo(() => uniqueValues(pricedContracts, 'work'), [pricedContracts]);

  const closedByIdA = useMemo(() => {
    const map = new Map<number, number>();
    if (!summary) return map;
    for (const [id, aggregate] of Object.entries(summary.contracts)) {
      map.set(Number(id), (aggregate.k?.[1] ?? 0) + (aggregate.u?.[1] ?? 0));
    }
    return map;
  }, [summary]);

  const location = useLocation();
  const navigate = useNavigate();
  const selectedIdA = parseId(params.get('contract'));
  const selectedIdH = parseId(params.get('row'));
  const selectedObject = params.get('objectCard');
  const selectedContractor = params.get('contractorCard');
  const currentCardOpen =
    selectedIdA !== null || Boolean(selectedObject) || Boolean(selectedContractor);
  const locationState = location.state as
    | { cardDepth?: number; returnToCard?: ReturnCardTarget }
    | null;
  const cardDepth = locationState?.cardDepth ?? 0;
  const nextCardDepth = currentCardOpen ? Math.max(cardDepth, 1) + 1 : 1;
  const canGoBack = currentCardOpen && cardDepth > 1;
  const goBack = useCallback(() => navigate(-1), [navigate]);

  const openContract = useCallback(
    (idA: number, idH: number) => {
      // push, а не replace: кнопка «Назад» должна закрывать карточку.
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.delete('objectCard');
          updated.delete('contractorCard');
          updated.set('contract', String(idA));
          updated.set('row', String(idH));
          return updated;
        },
        { state: { ...locationState, cardDepth: nextCardDepth } },
      );
    },
    [setParams, nextCardDepth, locationState],
  );

  const openObject = useCallback(
    (value: string) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.delete('contract');
          updated.delete('row');
          updated.delete('contractorCard');
          updated.set('objectCard', value);
          return updated;
        },
        { state: { ...locationState, cardDepth: nextCardDepth } },
      );
    },
    [setParams, nextCardDepth, locationState],
  );

  const closeObject = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        return updated;
      },
      { replace: true, state: location.state },
    );
  }, [setParams, location.state]);

  const openContractor = useCallback(
    (value: string) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.delete('contract');
          updated.delete('row');
          updated.delete('objectCard');
          updated.set('contractorCard', value);
          return updated;
        },
        { state: { ...locationState, cardDepth: nextCardDepth } },
      );
    },
    [setParams, nextCardDepth, locationState],
  );

  const closeContractor = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        return updated;
      },
      { replace: true, state: location.state },
    );
  }, [setParams, location.state]);

  const closeContract = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contract');
        updated.delete('row');
        return updated;
      },
      { replace: true, state: location.state },
    );
  }, [setParams, location.state]);

  const toggleObjectFilter = useCallback(
    (value: string) => {
      patch({
        objects: objects.includes(value)
          ? objects.filter((item) => item !== value)
          : [...objects, value],
      });
    },
    [objects, patch],
  );

  const toggleContractorFilter = useCallback(
    (value: string) => {
      patch({
        contractors: contractors.includes(value)
          ? contractors.filter((item) => item !== value)
          : [...contractors, value],
      });
    },
    [contractors, patch],
  );

  const openEntityContracts = useCallback(
    (kind: 'contractor' | 'object', value: string) => {
      const key = kind === 'object' ? 'object' : 'contractor';
      navigate(`/contracts?${key}=${encodeURIComponent(value)}`, {
        state: { returnToCard: buildReturnCardTarget(kind, value) },
      });
    },
    [navigate],
  );

  const openEntityClosings = useCallback(
    (kind: 'contractor' | 'object', value: string) => {
      const key = kind === 'object' ? 'object' : 'contractor';
      navigate(`/closings?${key}=${encodeURIComponent(value)}`, {
        state: { returnToCard: buildReturnCardTarget(kind, value) },
      });
    },
    [navigate],
  );

  if (contractsState === 'loading') {
    return <ContractsSkeleton />;
  }

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Реестр" title="Договоры" />
        <ErrorNotice
          title="Реестр недоступен"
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

  const backToCard =
    locationState?.returnToCard ??
    (objects.length === 1
      ? buildReturnCardTarget('object', objects[0])
      : contractors.length === 1
        ? buildReturnCardTarget('contractor', contractors[0])
        : null);

  const buildExportMeta = (options: ExportRequestOptions): ExportMeta => {
    const note = excludeCis ? 'Города CIS исключены из выгрузки' : undefined;
    const source = options.scope === 'all' ? baseContracts : filtered;
    const summary = summarizeTableRows(source);
    const stats = [
      { label: 'Договоров, шт.', value: formatNumber(summary.contracts) },
      { label: 'Подрядчиков, шт.', value: formatNumber(summary.contractors) },
      { label: 'Объектов, шт.', value: formatNumber(summary.objects) },
    ];
    const context = collectExportContext(source);
    if (options.scope === 'all') {
      return {
        title: 'Реестр договоров',
        subtitle: 'Все договоры (без фильтров)',
        sourceDate: meta?.exportedAt,
        note,
        stats,
        context,
      };
    }
    const applied: string[] = [];
    if (searchTerm.trim()) applied.push(`Поиск: «${searchTerm.trim()}»`);
    if (objects.length > 0) applied.push(`Объект: ${objects.join(', ')}`);
    if (contractors.length > 0) applied.push(`Подрядчик: ${contractors.join(', ')}`);
    if (works.length > 0) applied.push(`Вид работ: ${works.join(', ')}`);
    if (status !== 'all') applied.push(`Статус: ${STATUS_FILTER_LABELS[status]}`);
    if (dateFrom || dateTo) {
      applied.push(
        `Период: ${dateFrom ? formatDate(dateFrom) : '…'} — ${dateTo ? formatDate(dateTo) : '…'}`,
      );
    }
    if (costFrom.trim() || costTo.trim()) {
      applied.push(
        `Стоимость: ${costFrom.trim() ? `от ${formatCostFilter(costFrom)}` : ''}${
          costTo.trim() ? ` до ${formatCostFilter(costTo)}` : ''
        }`.trim(),
      );
    }
    return {
      title: 'Реестр договоров',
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
        title="Договоры"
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
              defaultFileName={defaultExportName('Договоры')}
              availableScopes={['filtered', 'all']}
              getMeta={buildExportMeta}
              getSheets={({ scope, format }) => {
                const source = scope === 'all' ? baseContracts : filtered;
                const withStatus = format !== 'xlsx';
                const visible = (id: string) => !tableSettings.hiddenColumns.has(id);
                return [
                  {
                    name: 'Договоры',
                    countLabel: 'Договоров',
                    columns: [
                      {
                        header: 'ID A',
                        format: 'integer',
                        total: false,
                        defaultSelected: visible('idA'),
                      },
                      { header: 'Объект', defaultSelected: visible('object'), noWrap: true },
                      { header: 'Работа', defaultSelected: visible('work') },
                      { header: 'Подрядчик', defaultSelected: visible('contractor') },
                      { header: 'Договор', defaultSelected: visible('contract') },
                      { header: 'Дата', format: 'date', defaultSelected: visible('date') },
                      { header: 'Стоимость', format: 'money', defaultSelected: visible('cost') },
                      { header: 'Оплачено', format: 'money', defaultSelected: visible('paid') },
                      { header: 'Закрыто', format: 'money', defaultSelected: visible('closed') },
                      { header: 'К закрытию', format: 'money', defaultSelected: visible('toClose') },
                      ...(withStatus
                        ? [
                            {
                              header: 'Статус',
                              format: 'status' as const,
                              defaultSelected: false,
                            },
                          ]
                        : []),
                    ],
                    rows: source.map((row) => {
                      const closed = closedByIdA.get(row.idA) ?? 0;
                      const url = row.contractUrl || extractLinks(row.contract)[0];
                      const contractLabel =
                        stripLinks(row.contract) || row.contract || (url ? 'Договор' : '');
                      return [
                        row.idA,
                        row.object,
                        row.work,
                        row.contractor,
                        { text: contractLabel, url },
                        row.date,
                        row.cost,
                        row.paid,
                        closed,
                        (row.paid ?? 0) - closed,
                        ...(withStatus ? [row.statusA] : []),
                      ];
                    }),
                  },
                ];
              }}
            />
          </>
        }
      />

      {summaryState === 'error' ? (
        <ErrorNotice
          title="KPI недоступны"
          description={summaryError ?? undefined}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      ) : (
        <KpiGrid kpi={kpi} loading={summaryState === 'loading'} />
      )}

      <Card className="overflow-hidden">
        <FiltersBar
          filters={filters}
          searchValue={search}
          onSearchChange={setSearch}
          settings={tableSettings}
          onPatch={patch}
          onReset={reset}
        />
        <TableStats
          stats={tableStats}
          objectOptions={objectOptions}
          contractorOptions={contractorOptions}
          workOptions={workOptions}
          filters={filters}
          statusCounts={statusCounts}
          onPatch={patch}
        />
        <ContractsTable
          rows={filtered}
          total={pricedContracts.length}
          closedByIdA={closedByIdA}
          selectedRowId={selectedIdH ?? undefined}
          selectedObjects={objects}
          selectedContractors={contractors}
          onOpen={openContract}
          onOpenObject={openObject}
          onOpenContractor={openContractor}
          onToggleObjectFilter={toggleObjectFilter}
          onToggleContractorFilter={toggleContractorFilter}
          settings={tableSettings}
        />
      </Card>

      <ContractDrawer
        key={selectedIdA !== null ? `${selectedIdA}-${selectedIdH ?? ''}` : 'none'}
        idA={selectedIdA}
        idH={selectedIdH}
        onClose={closeContract}
        onBack={canGoBack ? goBack : undefined}
        onOpenObject={openObject}
        onOpenContractor={openContractor}
      />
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
