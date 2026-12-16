import { useEffect, useMemo } from 'react';
import { Building2, Layers, Users, Wallet } from 'lucide-react';
import { ContractorsList } from '../components/analytics/ContractorsList';
import { Ks2Donut } from '../components/analytics/Ks2Donut';
import { PaymentsChart } from '../components/analytics/PaymentsChart';
import { TopObjectsChart } from '../components/analytics/TopObjectsChart';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { StatCard } from '../components/ui/StatCard';
import {
  computeKpiFromSummary,
  contractedIds,
  EMPTY_KPI,
  EMPTY_KS2_SUMMARY,
  monthlyPayments,
  monthlyPaymentsFromSummary,
  summarizeKs2Statuses,
  summarizeKs2StatusesFromSummary,
  topCategories,
} from '../data/selectors';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { formatMoneyCompact, formatNumber } from '../lib/format';

export function AnalyticsPage() {
  usePageTitle('Аналитика');

  const {
    contracts,
    summary: dataSummary,
    related,
    contractsState,
    summaryState,
    relatedState,
    relatedError,
    error,
    summaryError,
    excludeCis,
    ensureRelated,
    reload,
  } = useQiurkData();

  const baseContracts = useMemo(
    () => (excludeCis ? excludeCisObjects(contracts) : contracts),
    [contracts, excludeCis],
  );

  useEffect(() => {
    if (excludeCis) void ensureRelated();
  }, [excludeCis, ensureRelated]);

  const kpi = useMemo(
    () => (dataSummary ? computeKpiFromSummary(baseContracts, dataSummary) : EMPTY_KPI),
    [baseContracts, dataSummary],
  );
  const monthly = useMemo(() => {
    if (!dataSummary) return [];
    if (excludeCis) {
      return relatedState === 'ready'
        ? monthlyPayments(contractedIds(baseContracts), related.oplaty)
        : [];
    }
    return monthlyPaymentsFromSummary(dataSummary);
  }, [dataSummary, excludeCis, relatedState, baseContracts, related.oplaty]);
  const ks2 = useMemo(() => {
    if (!dataSummary) return EMPTY_KS2_SUMMARY;
    if (excludeCis) {
      return relatedState === 'ready'
        ? summarizeKs2Statuses(contractedIds(baseContracts), related.ks2)
        : EMPTY_KS2_SUMMARY;
    }
    return summarizeKs2StatusesFromSummary(dataSummary);
  }, [dataSummary, excludeCis, relatedState, baseContracts, related.ks2]);
  const objects = useMemo(() => topCategories(baseContracts, 'object', 10), [baseContracts]);
  const contractors = useMemo(
    () => topCategories(baseContracts, 'contractor', 8),
    [baseContracts],
  );

  const averageContract =
    kpi.contractedUnique > 0 ? kpi.contractedCost / kpi.contractedUnique : 0;
  const loading = summaryState === 'loading' || (excludeCis && relatedState !== 'ready');

  if (contractsState === 'loading') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Аналитика" title="Аналитика" description="Загружаем данные." />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-4 h-7 w-32" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-3">
            <Skeleton className="h-[280px] w-full" />
          </Card>
          <Card className="p-5">
            <Skeleton className="h-[280px] w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Аналитика" title="Аналитика" />
        <ErrorNotice
          title="Аналитика недоступна"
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
        <PageHeader eyebrow="Аналитика" title="Аналитика" />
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

  if (excludeCis && relatedState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Аналитика" title="Аналитика" />
        <ErrorNotice
          title="Не удалось загрузить связанные данные для фильтра СНГ"
          description={relatedError ?? undefined}
          action={
            <Button size="sm" onClick={() => void ensureRelated()}>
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
        eyebrow="Сводка"
        title="Аналитика"
        description="Сводная картина по законтрактованным договорам: динамика оплат, структура КС2 и концентрация по объектам и подрядчикам."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Средний договор"
          value={formatMoneyCompact(averageContract)}
          hint={`${formatNumber(kpi.contractedUnique)} уникальных договоров`}
          icon={Wallet}
          tone="accent"
        />
        <StatCard
          label="Объектов"
          value={formatNumber(kpi.objectCount)}
          hint="в законтрактованных строках"
          icon={Building2}
          tone="success"
        />
        <StatCard
          label="Подрядчиков"
          value={formatNumber(kpi.contractorCount)}
          hint="уникальных контрагентов"
          icon={Users}
          tone="info"
        />
        <StatCard
          label="Видов работ"
          value={formatNumber(kpi.workKinds)}
          hint="уникальных формулировок"
          icon={Layers}
          tone="warning"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>Оплаты по месяцам</CardTitle>
              <CardDescription>
                Сумма платежей по законтрактованным договорам, включая промежутки без оплат
              </CardDescription>
            </div>
          </CardHeader>
          <div className="px-2 pb-4 sm:px-4">
            {loading ? <Skeleton className="h-[280px] w-full" /> : <PaymentsChart data={monthly} />}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>КС2 по статусам</CardTitle>
              <CardDescription>Количество и сумма актов</CardDescription>
            </div>
          </CardHeader>
          <div className="px-4 pb-4">
            {loading ? <Skeleton className="h-[380px] w-full" /> : <Ks2Donut summary={ks2} />}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>Топ-10 объектов</CardTitle>
              <CardDescription>По сумме договоров со статусом «законтрактован»</CardDescription>
            </div>
          </CardHeader>
          <div className="px-2 pb-4 sm:px-4">
            {loading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : objects.length === 0 ? (
              <EmptyState title="Нет данных по объектам" />
            ) : (
              <TopObjectsChart data={objects} />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Топ-8 подрядчиков</CardTitle>
              <CardDescription>По сумме договоров</CardDescription>
            </div>
          </CardHeader>
          <div className="px-4 pb-4">
            {loading ? <Skeleton className="h-[300px] w-full" /> : <ContractorsList data={contractors} />}
          </div>
        </Card>
      </div>
    </div>
  );
}
