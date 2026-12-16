import { useEffect, useMemo } from 'react';
import { Ban, CheckCircle2, CircleDashed, ClipboardList, Clock3, Coins } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { Meter } from '../components/ui/Meter';
import { StatCard } from '../components/ui/StatCard';
import {
  computeKpiFromSummary,
  contractedIds,
  EMPTY_KPI,
  EMPTY_KS2_SUMMARY,
  summarizeKs2Statuses,
  summarizeKs2StatusesFromSummary,
} from '../data/selectors';
import { usePageTitle } from '../hooks/usePageTitle';
import { useQiurkData } from '../hooks/useQiurkData';
import { excludeCisObjects } from '../lib/cis';
import { cn } from '../lib/cn';
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent, plural } from '../lib/format';
import { statusLabel, statusTone, type Tone } from '../lib/status';

const barTone: Record<Tone, string> = {
  neutral: 'bg-muted',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

const thClass =
  'whitespace-nowrap border-b border-line bg-surface-2/70 px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
const tdClass = 'border-b border-line/60 px-3 py-2.5 align-middle';

export function Ks2StatusesPage() {
  usePageTitle('Статусы КС2');

  const {
    contracts,
    summary: dataSummary,
    related,
    contractsState,
    summaryState,
    relatedState,
    relatedError,
    summaryError,
    error,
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

  const summary = useMemo(() => {
    if (!dataSummary) return EMPTY_KS2_SUMMARY;
    if (excludeCis) {
      return relatedState === 'ready'
        ? summarizeKs2Statuses(contractedIds(baseContracts), related.ks2)
        : EMPTY_KS2_SUMMARY;
    }
    return summarizeKs2StatusesFromSummary(dataSummary);
  }, [dataSummary, excludeCis, relatedState, baseContracts, related.ks2]);
  const kpi = useMemo(
    () => (dataSummary ? computeKpiFromSummary(baseContracts, dataSummary) : EMPTY_KPI),
    [baseContracts, dataSummary],
  );

  const loading = summaryState === 'loading' || (excludeCis && relatedState !== 'ready');

  if (contractsState === 'loading') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="КС2"
          title="Статусы КС2"
          description="Загружаем акты и связанные договоры."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-4 h-7 w-32" />
            </div>
          ))}
        </div>
        <Card className="p-5">
          <Skeleton className="h-72 w-full" />
        </Card>
      </div>
    );
  }

  if (contractsState === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="КС2" title="Статусы КС2" />
        <ErrorNotice
          title="Данные КС2 недоступны"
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
        <PageHeader eyebrow="КС2" title="Статусы КС2" />
        <ErrorNotice
          title="Не удалось загрузить агрегаты КС2"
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
        <PageHeader eyebrow="КС2" title="Статусы КС2" />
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
        eyebrow="КС2"
        title="Статусы КС2"
        description="Распределение актов по статусам, количеству и суммам — по договорам со статусом «законтрактован»."
        actions={
          <Badge tone="accent" className="h-7 px-3 text-[12px]">
            {formatNumber(summary.totalCount)}{' '}
            {plural(summary.totalCount, 'акт', 'акта', 'актов')}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Всего актов"
          value={formatNumber(summary.totalCount)}
          hint="по активным договорам"
          icon={ClipboardList}
          tone="accent"
          loading={loading}
        />
        <StatCard
          label="Сумма КС2"
          value={formatMoneyCompact(summary.totalSum)}
          valueTitle={formatMoney(summary.totalSum)}
          hint="все статусы"
          icon={Coins}
          tone="neutral"
          loading={loading}
        />
        <StatCard
          label="Оплачено"
          value={formatNumber(kpi.ks2PaidCount)}
          hint={formatMoneyCompact(kpi.ks2PaidSum)}
          icon={CheckCircle2}
          tone="success"
          loading={loading}
        />
        <StatCard
          label="В работе"
          value={formatNumber(kpi.ks2WorkCount)}
          hint={formatMoneyCompact(kpi.ks2WorkSum)}
          icon={Clock3}
          tone="accent"
          loading={loading}
        />
        <StatCard
          label="Ожидаем КС"
          value={formatNumber(kpi.ks2Awaiting)}
          hint="акты без закрывающего КС"
          icon={CircleDashed}
          tone="warning"
          loading={loading}
        />
        <StatCard
          label="Расторжение"
          value={formatNumber(kpi.ks2Cancelled)}
          hint="акты в расторжении"
          icon={Ban}
          tone="danger"
          loading={loading}
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-line">
          <div>
            <CardTitle>Распределение по статусам</CardTitle>
            <CardDescription>
              Доли считаются внутри выборки активных договоров
            </CardDescription>
          </div>
        </CardHeader>

        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : summary.entries.length === 0 ? (
          <EmptyState
            title="Актов КС2 не найдено"
            description="Среди законтрактованных договоров нет связанных актов КС2."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] table-fixed border-separate border-spacing-0 text-[13px]">
              <colgroup>
                <col style={{ width: '22%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '25%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '25%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th className={thClass}>Статус</th>
                  <th className={cn(thClass, 'text-right')}>Кол-во</th>
                  <th className={thClass}>Доля количества</th>
                  <th className={cn(thClass, 'text-right')}>Сумма</th>
                  <th className={thClass}>Доля суммы</th>
                </tr>
              </thead>
              <tbody>
                {summary.entries.map((entry) => {
                  const tone = statusTone(entry.status);

                  return (
                    <tr key={entry.status} className="transition-colors hover:bg-surface-2/60">
                      <td className={tdClass}>
                        <Badge tone={tone}>{statusLabel(entry.status)}</Badge>
                      </td>
                      <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums')}>
                        {formatNumber(entry.count)}
                      </td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-3">
                          <Meter value={entry.countShare} className="w-28" barClassName={barTone[tone]} />
                          <span className="w-14 text-right text-[12px] tabular-nums text-muted">
                            {formatPercent(entry.countShare)}
                          </span>
                        </div>
                      </td>
                      <td className={cn(tdClass, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                        {formatMoney(entry.sum)}
                      </td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-3">
                          <Meter value={entry.sumShare} className="w-28" barClassName={barTone[tone]} />
                          <span className="w-14 text-right text-[12px] tabular-nums text-muted">
                            {formatPercent(entry.sumShare)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-surface-2/70 font-semibold">
                  <td className={cn(tdClass, 'border-b-0 text-ink')}>Итого</td>
                  <td className={cn(tdClass, 'border-b-0 text-right tabular-nums text-ink')}>
                    {formatNumber(summary.totalCount)}
                  </td>
                  <td className={cn(tdClass, 'border-b-0 text-[12px] text-muted')}>100%</td>
                  <td className={cn(tdClass, 'border-b-0 text-right tabular-nums text-ink')}>
                    {formatMoney(summary.totalSum)}
                  </td>
                  <td className={cn(tdClass, 'border-b-0 text-[12px] text-muted')}>100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
