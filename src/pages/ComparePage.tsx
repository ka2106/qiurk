import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, RefreshCw } from 'lucide-react';
import { fetchSnapshotDataset, type SnapshotDataset } from '../data/source';
import { useQiurkData } from '../hooks/useQiurkData';
import { cn } from '../lib/cn';
import {
  formatDate,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
} from '../lib/format';
import {
  buildSnapshotComparison,
  formatCompareMetric,
  formatDelta,
  metricDeltaClass,
  type CompareMetric,
  type DatasetDiff,
  type DiffItem,
} from '../lib/snapshotCompare';
import { buildPeriodSlices, type SliceGranularity } from '../lib/snapshotSlices';
import { PeriodSlicesChart } from '../components/analytics/PeriodSlicesChart';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { controlClass } from '../components/ui/Controls';
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback';
import { SegmentedControl } from '../components/ui/SegmentedControl';

const MAX_ITEMS = 150;

function SnapshotSelect({
  label,
  value,
  dates,
  onChange,
}: {
  label: string;
  value: string;
  dates: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-[190px] flex-col gap-1.5">
      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(controlClass, 'h-10 cursor-pointer text-[13px]')}
      >
        {[...dates].reverse().map((date) => (
          <option key={date} value={date}>
            {formatDate(date)}
          </option>
        ))}
      </select>
    </label>
  );
}

function DeltaCell({ metric }: { metric: CompareMetric }) {
  if (metric.delta === 0) return <span className="text-muted">—</span>;
  return (
    <span className={cn('font-medium tabular-nums', metricDeltaClass(metric.delta))}>
      {formatDelta(metric)}
    </span>
  );
}

function signedCount(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(value))}`;
}

function signedMoney(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatMoney(Math.abs(value))}`;
}

function deltaTone(value: number): string {
  if (value > 0) return 'text-success';
  if (value < 0) return 'text-danger';
  return 'text-muted';
}

function Ks2MetricTile({
  label,
  count,
  money,
  tone,
  hint,
}: {
  label: string;
  count: number;
  money: number;
  tone?: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/30 p-3">
      <p className="text-[10px] uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className={cn('mt-1 text-[15px] font-semibold tabular-nums text-ink', tone)}>
        {signedCount(count)} шт.
      </p>
      <p className={cn('mt-0.5 text-[11px] tabular-nums text-muted', tone)}>
        {signedMoney(money)}
      </p>
      {hint ? <p className="mt-0.5 text-[10px] text-muted">{hint}</p> : null}
    </div>
  );
}

function DiffList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: 'success' | 'danger' | 'warning';
  items: readonly DiffItem[];
}) {
  if (items.length === 0) return null;
  const visible = items.slice(0, MAX_ITEMS);
  const toneClass =
    tone === 'success'
      ? 'text-success'
      : tone === 'danger'
        ? 'text-danger'
        : 'text-warning';
  return (
    <div className="min-w-0">
      <p className={cn('mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]', toneClass)}>
        {title} · {formatNumber(items.length)}
      </p>
      <div className="max-h-[320px] overflow-auto rounded-xl border border-line">
        <ul className="divide-y divide-line/60">
          {visible.map((item) => (
            <li key={item.key} className="px-3 py-2 text-[12px]">
              <p className="font-medium text-ink">{item.title}</p>
              {item.detail ? <p className="mt-0.5 text-[11px] text-muted">{item.detail}</p> : null}
              {item.before ? (
                <p className="mt-1 text-[11px] text-muted">Было: {item.before}</p>
              ) : null}
              {item.after ? (
                <p className="mt-0.5 text-[11px] text-ink-soft">Стало: {item.after}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      {items.length > MAX_ITEMS ? (
        <p className="mt-1 text-[10.5px] text-muted">
          Показаны первые {MAX_ITEMS} из {formatNumber(items.length)}
        </p>
      ) : null}
    </div>
  );
}

function DiffSection({
  title,
  diff,
  baseDate,
  compareDate,
}: {
  title: string;
  diff: DatasetDiff;
  baseDate: string;
  compareDate: string;
}) {
  const total = diff.added.length + diff.removed.length + diff.changed.length;
  return (
    <Card>
      <CardHeader className="border-b border-line/70">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            {formatDate(baseDate)} → {formatDate(compareDate)}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-success-soft px-2.5 py-1 font-medium text-success">
            + {formatNumber(diff.added.length)}
          </span>
          <span className="rounded-full bg-danger-soft px-2.5 py-1 font-medium text-danger">
            − {formatNumber(diff.removed.length)}
          </span>
          <span className="rounded-full bg-warning-soft px-2.5 py-1 font-medium text-warning">
            ~ {formatNumber(diff.changed.length)}
          </span>
        </div>
      </CardHeader>
      {total === 0 ? (
        <p className="px-4 py-5 text-[12px] text-muted sm:px-5">Изменений нет</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-3 sm:p-5">
          <DiffList title="Добавлено" tone="success" items={diff.added} />
          <DiffList title="Удалено" tone="danger" items={diff.removed} />
          <DiffList title="Изменено" tone="warning" items={diff.changed} />
        </div>
      )}
    </Card>
  );
}

export function ComparePage() {
  const { snapshots } = useQiurkData();
  const dates = useMemo(() => snapshots.map((item) => item.date), [snapshots]);
  const [baseDate, setBaseDate] = useState('');
  const [compareDate, setCompareDate] = useState('');
  const [baseData, setBaseData] = useState<SnapshotDataset | null>(null);
  const [compareData, setCompareData] = useState<SnapshotDataset | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [loadToken, setLoadToken] = useState(0);
  const [granularity, setGranularity] = useState<SliceGranularity>('month');

  const effectiveCompare = dates.includes(compareDate)
    ? compareDate
    : dates.length > 0
      ? dates[dates.length - 1]
      : '';
  const defaultBase = dates.length > 1 ? dates[dates.length - 2] : dates[0] ?? '';
  const effectiveBase = dates.includes(baseDate) ? baseDate : defaultBase;

  useEffect(() => {
    if (!effectiveBase || !effectiveCompare) return;
    const controller = new AbortController();
    async function load() {
      setState('loading');
      setError(null);
      setBaseData(null);
      setCompareData(null);
      try {
        const [base, compare] = await Promise.all([
          fetchSnapshotDataset(effectiveBase, controller.signal),
          fetchSnapshotDataset(effectiveCompare, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setBaseData(base);
        setCompareData(compare);
        setState('ready');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : String(loadError));
        setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [effectiveBase, effectiveCompare, loadToken]);

  const comparison = useMemo(
    () => (baseData && compareData ? buildSnapshotComparison(baseData, compareData) : null),
    [baseData, compareData],
  );

  const slices = useMemo(
    () => (compareData ? buildPeriodSlices(compareData, granularity) : []),
    [compareData, granularity],
  );
  const sliceLimit = granularity === 'day' ? 30 : granularity === 'week' ? 26 : 36;
  const visibleSlices = useMemo(() => slices.slice(-sliceLimit), [slices, sliceLimit]);

  const ks2CountDelta =
    comparison?.metrics.find((metric) => metric.key === 'ks2Count')?.delta ?? 0;
  const ks2SumDelta =
    comparison?.metrics.find((metric) => metric.key === 'ks2Sum')?.delta ?? 0;

  function swapDates() {
    if (!effectiveBase || !effectiveCompare) return;
    const base = effectiveBase;
    setBaseDate(effectiveCompare);
    setCompareDate(base);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Аналитика"
        title="Сравнение дат"
        description="Выберите два ежедневных снимка данных и посмотрите динамику показателей и изменения записей."
      />

      {dates.length === 0 ? (
        <Card>
          <EmptyState
            title="Снимков данных пока нет"
            description="Ежедневный снимок сохраняется автоматически в 20:00. Также добавьте его вручную командой npm run snapshot:data."
          />
        </Card>
      ) : (
        <>
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <SnapshotSelect
                label="Данные от"
                value={effectiveBase}
                dates={dates}
                onChange={setBaseDate}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={swapDates}
                disabled={!effectiveBase || !effectiveCompare}
                aria-label="Поменять даты местами"
              >
                <ArrowLeftRight size={14} />
              </Button>
              <SnapshotSelect
                label="Сравнить с"
                value={effectiveCompare}
                dates={dates}
                onChange={setCompareDate}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLoadToken((value) => value + 1)}
                disabled={state === 'loading'}
              >
                <RefreshCw size={14} />
                Обновить
              </Button>
              {dates.length === 1 ? (
                <p className="text-[11px] text-muted">
                  Доступен только один снимок — сравнение появится после следующей даты.
                </p>
              ) : null}
            </div>
          </Card>

          {state === 'loading' ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : null}

          {state === 'error' ? (
            <ErrorNotice
              title="Не удалось загрузить снимки"
              description={error ?? undefined}
              action={
                <Button size="sm" onClick={() => setLoadToken((value) => value + 1)}>
                  Повторить
                </Button>
              }
            />
          ) : null}

          {state === 'ready' && comparison && baseData && compareData ? (
            <>
              <Card>
                <CardHeader className="border-b border-line/70">
                  <div>
                    <CardTitle>Ключевые показатели</CardTitle>
                    <CardDescription>
                      {formatDate(baseData.date)} → {formatDate(compareData.date)}
                    </CardDescription>
                  </div>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[12px]">
                    <thead>
                      <tr>
                        <th className="border-b border-line bg-surface-2/80 px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                          Показатель
                        </th>
                        <th className="border-b border-line bg-surface-2/80 px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                          {formatDate(baseData.date)}
                        </th>
                        <th className="border-b border-line bg-surface-2/80 px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                          {formatDate(compareData.date)}
                        </th>
                        <th className="border-b border-line bg-surface-2/80 px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                          Изменение
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.metrics.map((metric) => (
                        <tr key={metric.key} className="hover:bg-surface-2/40">
                          <td className="border-b border-line/60 px-4 py-2.5 font-medium text-ink">
                            {metric.label}
                          </td>
                          <td className="border-b border-line/60 px-4 py-2.5 text-right tabular-nums text-ink-soft">
                            {formatCompareMetric(metric, metric.base)}
                          </td>
                          <td className="border-b border-line/60 px-4 py-2.5 text-right tabular-nums text-ink">
                            {formatCompareMetric(metric, metric.compare)}
                          </td>
                          <td className="border-b border-line/60 px-4 py-2.5 text-right tabular-nums">
                            <DeltaCell metric={metric} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <CardHeader className="border-b border-line/70">
                  <div>
                    <CardTitle>Изменения КС2</CardTitle>
                    <CardDescription>
                      {formatDate(baseData.date)} → {formatDate(compareData.date)} · переходы
                      статусов, добавленные и удалённые акты
                    </CardDescription>
                  </div>
                </CardHeader>
                <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
                  <Ks2MetricTile
                    label="Δ КС2"
                    count={ks2CountDelta}
                    money={ks2SumDelta}
                    tone={deltaTone(ks2CountDelta)}
                    hint={`изменено записей: ${formatNumber(comparison.ks2Summary.changedCount)}`}
                  />
                  <Ks2MetricTile
                    label="Добавлено"
                    count={comparison.ks2Summary.addedCount}
                    money={comparison.ks2Summary.addedSum}
                    tone="text-success"
                  />
                  <Ks2MetricTile
                    label="Удалено"
                    count={-comparison.ks2Summary.removedCount}
                    money={-comparison.ks2Summary.removedSum}
                    tone="text-danger"
                  />
                  <Ks2MetricTile
                    label="Сменили статус"
                    count={comparison.ks2Summary.statusChangedCount}
                    money={comparison.ks2Summary.statusChangedSum}
                    tone={comparison.ks2Summary.statusChangedCount > 0 ? 'text-warning' : undefined}
                  />
                </div>

                {comparison.ks2Transitions.length > 0 ? (
                  <div className="border-t border-line px-4 py-4 sm:px-5">
                    <h3 className="text-[12px] font-semibold text-ink">Переходы статусов</h3>
                    <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                      <table className="w-full min-w-[460px] border-separate border-spacing-0 text-[12px]">
                        <thead>
                          <tr>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Было
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Стало
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Документов
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Сумма
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {comparison.ks2Transitions.map((transition, index) => (
                            <tr
                              key={`${transition.from}-${transition.to}-${index}`}
                              className="hover:bg-surface-2/40"
                            >
                              <td className="border-b border-line/60 px-3 py-2 text-ink-soft">
                                {transition.from}
                              </td>
                              <td className="border-b border-line/60 px-3 py-2 font-medium text-ink">
                                {transition.to}
                              </td>
                              <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink">
                                {formatNumber(transition.count)}
                              </td>
                              <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink">
                                {formatMoney(transition.sum)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-line px-4 py-3 text-[12px] text-muted sm:px-5">
                    Смен статусов КС2 между выбранными датами нет.
                  </div>
                )}

                {comparison.ks2StatusDeltas.length > 0 ? (
                  <div className="border-t border-line px-4 py-4 sm:px-5">
                    <h3 className="text-[12px] font-semibold text-ink">Срез по статусам КС2</h3>
                    <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-line">
                      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[12px]">
                        <thead>
                          <tr>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Статус
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              {formatDate(baseData.date)}, шт.
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              {formatDate(baseData.date)}, сумма
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              {formatDate(compareData.date)}, шт.
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              {formatDate(compareData.date)}, сумма
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Δ шт.
                            </th>
                            <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Δ сумма
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {comparison.ks2StatusDeltas.map((item) => {
                            const countDelta = item.compareCount - item.baseCount;
                            const sumDelta = item.compareSum - item.baseSum;
                            return (
                              <tr key={item.status} className="hover:bg-surface-2/40">
                                <td className="border-b border-line/60 px-3 py-2 font-medium text-ink">
                                  {item.status}
                                </td>
                                <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink-soft">
                                  {formatNumber(item.baseCount)}
                                </td>
                                <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink-soft">
                                  {formatMoneyCompact(item.baseSum)}
                                </td>
                                <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink">
                                  {formatNumber(item.compareCount)}
                                </td>
                                <td className="border-b border-line/60 px-3 py-2 text-right tabular-nums text-ink">
                                  {formatMoneyCompact(item.compareSum)}
                                </td>
                                <td
                                  className={cn(
                                    'border-b border-line/60 px-3 py-2 text-right tabular-nums',
                                    deltaTone(countDelta),
                                  )}
                                >
                                  {countDelta === 0 ? '—' : signedCount(countDelta)}
                                </td>
                                <td
                                  className={cn(
                                    'border-b border-line/60 px-3 py-2 text-right tabular-nums',
                                    deltaTone(sumDelta),
                                  )}
                                >
                                  {sumDelta === 0 ? '—' : signedMoney(sumDelta)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </Card>

              <Card>
                <CardHeader className="border-b border-line/70">
                  <div>
                    <CardTitle>Общие цифры: срезы по периодам</CardTitle>
                    <CardDescription>
                      Снимок на {formatDate(compareData.date)} ·{' '}
                      {granularity === 'day'
                        ? 'по дням'
                        : granularity === 'week'
                          ? 'по неделям'
                          : 'по месяцам'}
                    </CardDescription>
                  </div>
                  <SegmentedControl<SliceGranularity>
                    value={granularity}
                    onChange={setGranularity}
                    ariaLabel="Гранулярность срезов"
                    options={[
                      { value: 'day', label: 'Дни' },
                      { value: 'week', label: 'Недели' },
                      { value: 'month', label: 'Месяцы' },
                    ]}
                  />
                </CardHeader>
                <div className="px-3 pb-2 pt-4 sm:px-5">
                  <PeriodSlicesChart data={visibleSlices} />
                </div>
                <div className="border-t border-line px-4 pb-4 sm:px-5">
                  <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-line">
                    <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[12px]">
                      <thead>
                        <tr>
                          <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                            Период
                          </th>
                          <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                            Договоры
                          </th>
                          <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                            КС2
                          </th>
                          <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                            УПД
                          </th>
                          <th className="border-b border-line bg-surface-2/80 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                            Оплаты
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...visibleSlices].reverse().map((slice) => (
                          <tr key={slice.key} className="hover:bg-surface-2/40">
                            <td className="border-b border-line/60 px-3 py-2 font-medium text-ink">
                              {slice.label}
                            </td>
                            <td className="border-b border-line/60 px-3 py-2">
                              <div className="tabular-nums text-ink">
                                {formatNumber(slice.contractsCount)} шт.
                              </div>
                              <div className="text-[10.5px] tabular-nums text-muted">
                                {formatMoneyCompact(slice.contractsSum)}
                              </div>
                            </td>
                            <td className="border-b border-line/60 px-3 py-2">
                              <div className="tabular-nums text-ink">
                                {formatNumber(slice.ks2Count)} шт.
                              </div>
                              <div className="text-[10.5px] tabular-nums text-muted">
                                {formatMoneyCompact(slice.ks2Sum)}
                              </div>
                            </td>
                            <td className="border-b border-line/60 px-3 py-2">
                              <div className="tabular-nums text-ink">
                                {formatNumber(slice.updCount)} шт.
                              </div>
                              <div className="text-[10.5px] tabular-nums text-muted">
                                {formatMoneyCompact(slice.updSum)}
                              </div>
                            </td>
                            <td className="border-b border-line/60 px-3 py-2">
                              <div className="tabular-nums text-ink">
                                {formatNumber(slice.paymentsCount)} шт.
                              </div>
                              <div className="text-[10.5px] tabular-nums text-muted">
                                {formatMoneyCompact(slice.paymentsSum)}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {slices.length > visibleSlices.length ? (
                    <p className="mt-2 text-[10.5px] text-muted">
                      Показаны последние {visibleSlices.length} из {formatNumber(slices.length)}{' '}
                      периодов.
                    </p>
                  ) : null}
                </div>
              </Card>

              <DiffSection
                title="Договоры"
                diff={comparison.contracts}
                baseDate={baseData.date}
                compareDate={compareData.date}
              />
              <DiffSection
                title="КС2"
                diff={comparison.ks2}
                baseDate={baseData.date}
                compareDate={compareData.date}
              />
              <DiffSection
                title="УПД"
                diff={comparison.upd}
                baseDate={baseData.date}
                compareDate={compareData.date}
              />
              <DiffSection
                title="Оплаты"
                diff={comparison.oplaty}
                baseDate={baseData.date}
                compareDate={compareData.date}
              />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
