import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Banknote, CircleDollarSign, FileCheck2, Wallet } from 'lucide-react';
import { DynamicsChart, type DynamicsPoint } from '../components/analytics/DynamicsChart';
import { Ks2Donut } from '../components/analytics/Ks2Donut';
import { TopEntitiesList, type TopEntityMetric } from '../components/analytics/TopEntitiesList';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatCard } from '../components/ui/StatCard';
import {
  aggregateByEntity,
  computeKpiFromSummary,
  contractedIds,
  EMPTY_KPI,
  EMPTY_KS2_SUMMARY,
  monthlyClosures,
  monthlyClosuresFromSummary,
  monthlyPayments,
  monthlyPaymentsFromSummary,
  summarizeKs2Statuses,
  summarizeKs2StatusesFromSummary,
  type EntitySummaryRow,
} from '../data/selectors';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent } from '../lib/format';

type PeriodKey = '12m' | '2025' | '2026' | 'all';

const PERIOD_OPTIONS: ReadonlyArray<{ value: PeriodKey; label: string }> = [
  { value: '12m', label: '12 мес' },
  { value: '2025', label: '2025' },
  { value: '2026', label: '2026' },
  { value: 'all', label: 'Всё' },
];

const TOP_METRIC_OPTIONS: ReadonlyArray<{ value: TopEntityMetric; label: string }> = [
  { value: 'cost', label: 'Сумма' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'remainder', label: 'К закрытию' },
];

export function AnalyticsPage() {
  usePageTitle('Аналитика');
  const navigate = useNavigate();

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

  const [period, setPeriod] = useState<PeriodKey>('all');
  const [topMetric, setTopMetric] = useState<TopEntityMetric>('cost');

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

  const closures = useMemo(() => {
    if (!dataSummary) return [];
    if (excludeCis) {
      return relatedState === 'ready'
        ? monthlyClosures(contractedIds(baseContracts), related.ks2, related.upd)
        : [];
    }
    return monthlyClosuresFromSummary(dataSummary);
  }, [dataSummary, excludeCis, relatedState, baseContracts, related.ks2, related.upd]);

  const dynamics = useMemo<DynamicsPoint[]>(() => {
    const map = new Map<string, DynamicsPoint>();
    for (const point of monthly) {
      map.set(point.key, {
        key: point.key,
        label: point.label,
        payments: point.amount,
        closed: 0,
      });
    }
    for (const point of closures) {
      const existing = map.get(point.key);
      if (existing) existing.closed = point.total;
      else {
        map.set(point.key, {
          key: point.key,
          label: point.label,
          payments: 0,
          closed: point.total,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [monthly, closures]);

  const visibleDynamics = useMemo(() => {
    if (period === 'all') return dynamics;
    if (period === '12m') return dynamics.slice(-12);
    return dynamics.filter((point) => point.key.startsWith(period));
  }, [dynamics, period]);

  const ks2 = useMemo(() => {
    if (!dataSummary) return EMPTY_KS2_SUMMARY;
    if (excludeCis) {
      return relatedState === 'ready'
        ? summarizeKs2Statuses(contractedIds(baseContracts), related.ks2)
        : EMPTY_KS2_SUMMARY;
    }
    return summarizeKs2StatusesFromSummary(dataSummary);
  }, [dataSummary, excludeCis, relatedState, baseContracts, related.ks2]);

  const objects = useMemo(
    () => (dataSummary ? aggregateByEntity(baseContracts, 'object', dataSummary) : []),
    [baseContracts, dataSummary],
  );
  const contractors = useMemo(
    () => (dataSummary ? aggregateByEntity(baseContracts, 'contractor', dataSummary) : []),
    [baseContracts, dataSummary],
  );

  const topObjects = useMemo(() => {
    const valueOf = (row: EntitySummaryRow) =>
      topMetric === 'cost' ? row.cost : topMetric === 'paid' ? row.paid : row.remainder;
    return [...objects]
      .sort((a, b) => valueOf(b) - valueOf(a) || a.name.localeCompare(b.name, 'ru'))
      .slice(0, 10);
  }, [objects, topMetric]);

  const topContractors = useMemo(() => {
    const valueOf = (row: EntitySummaryRow) =>
      topMetric === 'cost' ? row.cost : topMetric === 'paid' ? row.paid : row.remainder;
    return [...contractors]
      .sort((a, b) => valueOf(b) - valueOf(a) || a.name.localeCompare(b.name, 'ru'))
      .slice(0, 10);
  }, [contractors, topMetric]);

  const loading = summaryState === 'loading' || (excludeCis && relatedState !== 'ready');

  if (contractsState === 'loading') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Аналитика" title="Аналитика" />
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex h-full items-start gap-2 rounded-card border border-line bg-surface p-2.5 shadow-card sm:gap-3 sm:p-3.5 lg:p-4"
            >
              <Skeleton className="size-7 shrink-0 rounded-lg sm:size-9 sm:rounded-xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3 w-20 sm:h-3.5 sm:w-24" />
                <Skeleton className="mt-2 h-4 w-20 sm:h-5 sm:w-28" />
                <Skeleton className="mt-2 h-3 w-16 sm:w-20" />
              </div>
            </div>
          ))}
        </div>
        <Card className="p-5">
          <Skeleton className="h-[340px] w-full" />
        </Card>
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
      <PageHeader eyebrow="Сводка" title="Аналитика" />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="Сумма договоров"
          value={formatMoneyCompact(kpi.contractedCost)}
          valueTitle={formatMoney(kpi.contractedCost)}
          hint={loading ? '…' : `${formatNumber(kpi.contractedUnique)} договоров`}
          icon={Wallet}
          tone="info"
          loading={loading}
        />
        <StatCard
          label="Оплачено"
          value={formatMoneyCompact(kpi.contractedPaid)}
          valueTitle={formatMoney(kpi.contractedPaid)}
          hint={loading ? '…' : `${formatPercent(kpi.paidShare)} от суммы`}
          icon={Banknote}
          tone="accent"
          loading={loading}
        />
        <StatCard
          label="Закрыто"
          value={formatMoneyCompact(kpi.closedSum)}
          valueTitle={formatMoney(kpi.closedSum)}
          hint={loading ? '…' : `${formatPercent(kpi.closureShare)} от оплат`}
          icon={FileCheck2}
          tone="success"
          loading={loading}
        />
        <StatCard
          label="К закрытию"
          value={formatMoneyCompact(kpi.remainder)}
          valueTitle={formatMoney(kpi.remainder)}
          hint={loading ? '…' : 'оплачено − закрыто'}
          icon={CircleDollarSign}
          tone={kpi.remainder < 0 ? 'danger' : 'neutral'}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Динамика оплат и закрытий</CardTitle>
            <SegmentedControl
              value={period}
              options={PERIOD_OPTIONS}
              onChange={setPeriod}
              ariaLabel="Период графика"
            />
          </CardHeader>
          <div className="px-3 pb-4 sm:px-5">
            {loading ? (
              <Skeleton className="h-[360px] w-full" />
            ) : (
              <DynamicsChart data={visibleDynamics} />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Топ-10 объектов</CardTitle>
            <SegmentedControl
              value={topMetric}
              options={TOP_METRIC_OPTIONS}
              onChange={setTopMetric}
              ariaLabel="Метрика топов"
            />
          </CardHeader>
          <div className="px-3 pb-4 sm:px-5">
            {loading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <TopEntitiesList
                items={topObjects}
                metric={topMetric}
                kind="object"
                onOpen={(name) =>
                  navigate(`/entities?objectCard=${encodeURIComponent(name)}`, {
                    state: { cardDepth: 2 },
                  })
                }
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Топ-10 подрядчиков</CardTitle>
            <SegmentedControl
              value={topMetric}
              options={TOP_METRIC_OPTIONS}
              onChange={setTopMetric}
              ariaLabel="Метрика топов"
            />
          </CardHeader>
          <div className="px-3 pb-4 sm:px-5">
            {loading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <TopEntitiesList
                items={topContractors}
                metric={topMetric}
                kind="contractor"
                onOpen={(name) =>
                  navigate(`/entities?contractorCard=${encodeURIComponent(name)}`, {
                    state: { cardDepth: 2 },
                  })
                }
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Структура КС2 по статусам</CardTitle>
          </CardHeader>
          <div className="px-3 pb-4 sm:px-5">
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : (
              <Ks2Donut
                summary={ks2}
                onSelectStatus={(status) =>
                  navigate(`/closings?kind=ks2&status=${encodeURIComponent(status)}`)
                }
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
