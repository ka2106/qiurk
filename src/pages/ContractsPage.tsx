import { useCallback, useEffect, useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import { ContractDrawer } from '../components/contracts/ContractDrawer';
import { ContractsTable } from '../components/contracts/ContractsTable';
import { FiltersBar } from '../components/contracts/FiltersBar';
import { KpiGrid } from '../components/contracts/KpiGrid';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorNotice, Skeleton } from '../components/ui/Feedback';
import {
  computeKpi,
  countByStatus,
  filterContracts,
  uniqueValues,
} from '../data/selectors';
import { useContractsFilters } from '../hooks/useContractsFilters';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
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

  const { contracts, related, contractsState, relatedState, error, relatedError, reload } =
    useQiurkData();
  const { filters, patch, reset, params, setParams } = useContractsFilters();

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

  const { object, contractor, status } = filters;

  const filtered = useMemo(
    () => filterContracts(contracts, { search: searchTerm, object, contractor, status }),
    [contracts, searchTerm, object, contractor, status],
  );

  const kpi = useMemo(() => computeKpi(filtered, related), [filtered, related]);

  const statusBase = useMemo(
    () => filterContracts(contracts, { search: searchTerm, object, contractor, status: 'all' }),
    [contracts, searchTerm, object, contractor],
  );
  const statusCounts = useMemo(() => countByStatus(statusBase), [statusBase]);

  const objectOptions = useMemo(() => uniqueValues(contracts, 'object'), [contracts]);
  const contractorOptions = useMemo(() => uniqueValues(contracts, 'contractor'), [contracts]);

  const selectedIdA = parseId(params.get('contract'));
  const selectedIdH = parseId(params.get('row'));

  const openContract = useCallback(
    (idA: number, idH: number) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.set('contract', String(idA));
          updated.set('row', String(idH));
          return updated;
        },
        { replace: true },
      );
    },
    [setParams],
  );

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
        description="Все строки выгрузки с фильтрами по объекту, подрядчику и статусу. Клик по строке открывает карточку договора с КС2, УПД, ГО и оплатами."
        actions={
          <Badge tone="accent" className="h-7 gap-1.5 px-3 text-[12px]">
            <Database size={13} />
            {formatNumber(contracts.length)}{' '}
            {plural(contracts.length, 'строка', 'строки', 'строк')}
          </Badge>
        }
      />

      {relatedError ? (
        <ErrorNotice
          title="Связанные данные загружены не полностью"
          description={relatedError}
          action={
            <Button size="sm" onClick={reload}>
              Повторить
            </Button>
          }
        />
      ) : null}

      <KpiGrid kpi={kpi} loading={relatedState === 'loading'} />

      <Card className="overflow-hidden">
        <FiltersBar
          filters={filters}
          searchValue={search}
          onSearchChange={setSearch}
          objectOptions={objectOptions}
          contractorOptions={contractorOptions}
          statusCounts={statusCounts}
          resultCount={filtered.length}
          totalCount={contracts.length}
          onPatch={patch}
          onReset={reset}
        />
        <ContractsTable
          rows={filtered}
          total={contracts.length}
          selectedRowId={selectedIdH ?? undefined}
          onOpen={openContract}
        />
      </Card>

      <ContractDrawer idA={selectedIdA} idH={selectedIdH} onClose={closeContract} />
    </div>
  );
}
