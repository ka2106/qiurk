import { useCallback, useEffect, useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import { ContractDrawer } from '../components/contracts/ContractDrawer';
import { ContractsTable } from '../components/contracts/ContractsTable';
import { EntityDrawer } from '../components/contracts/EntityDrawer';
import { FiltersBar } from '../components/contracts/FiltersBar';
import { KpiGrid } from '../components/contracts/KpiGrid';
import { TableStats } from '../components/contracts/TableStats';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorNotice, Skeleton } from '../components/ui/Feedback';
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
import { excludeCisObjects } from '../lib/cis';
import { formatNumber, plural } from '../lib/format';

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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="rounded-card border border-line bg-surface p-5 shadow-card"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-7 w-32" />
            <Skeleton className="mt-3 h-3 w-40" />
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
    contractsState,
    summaryState,
    summaryError,
    error,
    excludeCis,
    reload,
  } = useQiurkData();
  const { filters, patch, reset, params, setParams } = useContractsFilters();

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

  const selectedIdA = parseId(params.get('contract'));
  const selectedIdH = parseId(params.get('row'));
  const selectedObject = params.get('objectCard');
  const selectedContractor = params.get('contractorCard');

  const openContract = useCallback(
    (idA: number, idH: number) => {
      // push, а не replace: кнопка «Назад» должна закрывать карточку.
      setParams((previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        updated.delete('contractorCard');
        updated.set('contract', String(idA));
        updated.set('row', String(idH));
        return updated;
      });
    },
    [setParams],
  );

  const openObject = useCallback(
    (value: string) => {
      setParams((previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contract');
        updated.delete('row');
        updated.delete('contractorCard');
        updated.set('objectCard', value);
        return updated;
      });
    },
    [setParams],
  );

  const closeObject = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('objectCard');
        return updated;
      },
      { replace: true },
    );
  }, [setParams]);

  const openContractor = useCallback(
    (value: string) => {
      setParams((previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contract');
        updated.delete('row');
        updated.delete('objectCard');
        updated.set('contractorCard', value);
        return updated;
      });
    },
    [setParams],
  );

  const closeContractor = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contractorCard');
        return updated;
      },
      { replace: true },
    );
  }, [setParams]);

  const closeContract = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('contract');
        updated.delete('row');
        return updated;
      },
      { replace: true },
    );
  }, [setParams]);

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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Реестр"
        title="Договоры"
        description="Все строки выгрузки с фильтрами по объекту, подрядчику и статусу. Клик по объекту или подрядчику сортирует таблицу, по строке — открывает карточку договора с КС2, УПД и оплатами."
        actions={
          <Badge tone="accent" className="h-7 gap-1.5 px-3 text-[12px]">
            <Database size={13} />
            {formatNumber(pricedContracts.length)}{' '}
            {plural(pricedContracts.length, 'строка', 'строки', 'строк')}
          </Badge>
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
          objectOptions={objectOptions}
          contractorOptions={contractorOptions}
          workOptions={workOptions}
          statusCounts={statusCounts}
          resultCount={filtered.length}
          totalCount={pricedContracts.length}
          onPatch={patch}
          onReset={reset}
        />
        <TableStats stats={tableStats} />
        <ContractsTable
          rows={filtered}
          total={pricedContracts.length}
          closedByIdA={closedByIdA}
          selectedRowId={selectedIdH ?? undefined}
          onOpen={openContract}
          onOpenObject={openObject}
          onOpenContractor={openContractor}
        />
      </Card>

      <ContractDrawer
        key={selectedIdA !== null ? `${selectedIdA}-${selectedIdH ?? ''}` : 'none'}
        idA={selectedIdA}
        idH={selectedIdH}
        onClose={closeContract}
        onOpenObject={openObject}
        onOpenContractor={openContractor}
      />
      <EntityDrawer
        key={selectedObject ?? 'none'}
        kind="object"
        name={selectedObject}
        onClose={closeObject}
        onOpenContract={openContract}
      />
      <EntityDrawer
        key={selectedContractor ?? 'none'}
        kind="contractor"
        name={selectedContractor}
        onClose={closeContractor}
        onOpenContract={openContract}
      />
    </div>
  );
}
