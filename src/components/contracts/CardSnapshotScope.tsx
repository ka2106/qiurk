import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeftRight, CalendarDays, X } from 'lucide-react';
import { buildIndices } from '../../data/indices';
import { fetchSnapshotDataset, type SnapshotDataset } from '../../data/source';
import { QiurkDataContext, type QiurkDataValue } from '../../hooks/qiurkDataContext';
import { useQiurkData } from '../../hooks/useQiurkData';
import type { CardMetric } from '../../lib/cardSnapshotMetrics';
import { cn } from '../../lib/cn';
import { formatDate, formatMoney, formatNumber } from '../../lib/format';
import {
  CardSnapshotContext,
  useCardSnapshot,
  type CardSnapshotContextValue,
  type CardSnapshotDataset,
} from './cardSnapshotContext';

function useSnapshotDataset(date: string | null, enabled: boolean) {
  const [dataset, setDataset] = useState<SnapshotDataset | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !date) return;
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchSnapshotDataset(date as string, controller.signal);
        if (!active) return;
        setDataset(result);
      } catch (loadError) {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [date, enabled]);

  return {
    dataset: enabled && date && dataset?.date === date ? dataset : null,
    loading: enabled && loading,
    error: enabled ? error : null,
  };
}

export function CardSnapshotProvider({ children }: { children: ReactNode }) {
  const global = useQiurkData();
  const dates = useMemo(() => global.snapshots.map((item) => item.date), [global.snapshots]);
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [compareDate, setCompareDate] = useState<string | null>(null);

  const effectiveDate =
    chosenDate && dates.includes(chosenDate) ? chosenDate : global.selectedDate;
  const needsOverride =
    effectiveDate !== null && effectiveDate !== global.selectedDate;

  const activeFetch = useSnapshotDataset(effectiveDate, needsOverride);
  const activeOverride =
    needsOverride && activeFetch.dataset && activeFetch.dataset.date === effectiveDate
      ? activeFetch.dataset
      : null;

  const overrideContext = useMemo<QiurkDataValue | null>(() => {
    if (!activeOverride) return null;
    return {
      ...global,
      contracts: activeOverride.contracts,
      related: activeOverride.related,
      indices: buildIndices(activeOverride.contracts, activeOverride.related),
      meta: activeOverride.meta,
      summary: activeOverride.summary,
      contractsState: 'ready',
      summaryState: 'ready',
      relatedState: 'ready',
      error: null,
      summaryError: null,
      relatedError: null,
      selectedDate: activeOverride.date,
      reload: () => {},
      ensureRelated: async () => {},
    };
  }, [activeOverride, global]);

  const globalDataset = useMemo<CardSnapshotDataset | null>(() => {
    if (
      global.contractsState !== 'ready' ||
      global.summaryState !== 'ready' ||
      !global.summary
    ) {
      return null;
    }
    return {
      date: global.selectedDate ?? global.meta?.today ?? '',
      contracts: global.contracts,
      related: global.related,
      summary: global.summary,
      meta: global.meta,
    };
  }, [
    global.contractsState,
    global.summaryState,
    global.summary,
    global.selectedDate,
    global.meta,
    global.contracts,
    global.related,
  ]);

  const activeDataset = useMemo<CardSnapshotDataset | null>(() => {
    if (activeOverride) {
      return {
        date: activeOverride.date,
        contracts: activeOverride.contracts,
        related: activeOverride.related,
        summary: activeOverride.summary,
        meta: activeOverride.meta,
      };
    }
    return needsOverride ? null : globalDataset;
  }, [activeOverride, needsOverride, globalDataset]);

  const compareNeedsFetch = Boolean(
    compareDate &&
      compareDate !== effectiveDate &&
      compareDate !== global.selectedDate,
  );
  const compareFetch = useSnapshotDataset(compareDate, compareNeedsFetch);

  const compareDataset = useMemo<CardSnapshotDataset | null>(() => {
    if (!compareDate) return null;
    if (compareDate === effectiveDate) return activeDataset;
    if (compareDate === global.selectedDate) return globalDataset;
    if (compareFetch.dataset && compareFetch.dataset.date === compareDate) {
      return {
        date: compareFetch.dataset.date,
        contracts: compareFetch.dataset.contracts,
        related: compareFetch.dataset.related,
        summary: compareFetch.dataset.summary,
        meta: compareFetch.dataset.meta,
      };
    }
    return null;
  }, [
    compareDate,
    effectiveDate,
    activeDataset,
    global.selectedDate,
    globalDataset,
    compareFetch.dataset,
  ]);

  const compareLoading =
    compareNeedsFetch
      ? compareFetch.loading
      : compareDate === effectiveDate && needsOverride
        ? activeFetch.loading
        : Boolean(
            compareDate === global.selectedDate &&
              (global.contractsState === 'loading' || global.summaryState === 'loading'),
          );
  const compareError = compareNeedsFetch
    ? compareFetch.error
    : compareDate === effectiveDate && needsOverride
      ? activeFetch.error
      : null;

  const value = useMemo<CardSnapshotContextValue>(
    () => ({
      dates,
      date: effectiveDate,
      setDate: (date: string) => setChosenDate(date),
      compareDate,
      setCompareDate,
      loading: needsOverride && activeFetch.loading,
      error: needsOverride ? activeFetch.error : null,
      compareLoading,
      compareError,
      activeDataset,
      compareDataset,
    }),
    [
      dates,
      effectiveDate,
      compareDate,
      needsOverride,
      activeFetch.loading,
      activeFetch.error,
      compareLoading,
      compareError,
      activeDataset,
      compareDataset,
    ],
  );

  const content = (
    <CardSnapshotContext.Provider value={value}>{children}</CardSnapshotContext.Provider>
  );

  return overrideContext ? (
    <QiurkDataContext.Provider value={overrideContext}>{content}</QiurkDataContext.Provider>
  ) : (
    content
  );
}

export function CardSnapshotToolbar() {
  const snapshot = useCardSnapshot();
  if (snapshot.dates.length === 0) return null;

  const otherDates = snapshot.dates.filter((date) => date !== snapshot.date);
  const suggestedCompare =
    snapshot.dates.filter((date) => snapshot.date && date < snapshot.date).at(-1) ??
    otherDates[0] ??
    snapshot.dates[0];

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2/30 px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
        <CalendarDays size={14} />
        Значения карточки на
      </span>
      <select
        aria-label="Дата значений в карточке"
        value={snapshot.date ?? ''}
        onChange={(event) => {
          if (event.target.value) snapshot.setDate(event.target.value);
        }}
        className="h-8 cursor-pointer rounded-lg border border-line bg-surface px-2 text-[11px] font-medium text-ink outline-none"
      >
        {snapshot.dates.map((date) => (
          <option key={date} value={date}>
            {formatDate(date)}
          </option>
        ))}
      </select>

      {snapshot.dates.length > 1 ? (
        snapshot.compareDate === null ? (
          <button
            type="button"
            onClick={() => snapshot.setCompareDate(suggestedCompare)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeftRight size={13} />
            Сравнить с датой
          </button>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <ArrowLeftRight size={13} />
            <select
              aria-label="Дата для сравнения"
              value={snapshot.compareDate}
              onChange={(event) => {
                if (event.target.value) snapshot.setCompareDate(event.target.value);
              }}
              className="h-8 cursor-pointer rounded-lg border border-line bg-surface px-2 text-[11px] font-medium text-ink outline-none"
            >
              {snapshot.dates.map((date) => (
                <option key={date} value={date}>
                  {formatDate(date)}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Скрыть сравнение"
              onClick={() => snapshot.setCompareDate(null)}
              className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <X size={13} />
            </button>
          </span>
        )
      ) : null}

      {snapshot.loading ? (
        <span className="text-[10.5px] text-muted">Загрузка снимка…</span>
      ) : null}
      {snapshot.compareLoading ? (
        <span className="text-[10.5px] text-muted">Загрузка даты сравнения…</span>
      ) : null}
      {snapshot.error ? (
        <span className="text-[10.5px] text-danger">{snapshot.error}</span>
      ) : null}
      {snapshot.compareError ? (
        <span className="text-[10.5px] text-danger">{snapshot.compareError}</span>
      ) : null}
    </div>
  );
}

function formatMetricValue(metric: CardMetric, value: number): string {
  return metric.format === 'money' ? formatMoney(value) : formatNumber(value);
}

function signedMetricDelta(metric: CardMetric, delta: number): string {
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  const absolute = Math.abs(delta);
  return `${sign}${formatMetricValue(metric, absolute)}`;
}

function metricDeltaTone(delta: number): string {
  if (delta > 0) return 'text-success';
  if (delta < 0) return 'text-danger';
  return 'text-muted';
}

export function CardSnapshotComparison({
  baseMetrics,
  compareMetrics,
  baseDate,
  compareDate,
}: {
  baseMetrics: readonly CardMetric[];
  compareMetrics: readonly CardMetric[];
  baseDate: string;
  compareDate: string;
}) {
  const compareByKey = new Map(compareMetrics.map((metric) => [metric.key, metric.value]));
  const hasChanges = baseMetrics.some(
    (metric) => (compareByKey.get(metric.key) ?? 0) !== metric.value,
  );

  return (
    <div className="mb-4 rounded-xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Сравнение дат
        </p>
        <p className="text-[11px] text-muted">
          {formatDate(baseDate)} → {formatDate(compareDate)}
        </p>
      </div>
      {!hasChanges ? (
        <p className="mt-2 text-[12px] text-muted">Показатели карточки не изменились.</p>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {baseMetrics.map((metric) => {
            const compareValue = compareByKey.get(metric.key) ?? 0;
            const delta = compareValue - metric.value;
            if (delta === 0) return null;
            return (
              <div
                key={metric.key}
                className="rounded-lg border border-line bg-surface-2/30 px-2.5 py-2"
              >
                <p className="truncate text-[9.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                  {metric.label}
                </p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
                  {formatMetricValue(metric, compareValue)}
                </p>
                <p className={cn('mt-0.5 text-[10.5px] tabular-nums', metricDeltaTone(delta))}>
                  {signedMetricDelta(metric, delta)}
                  <span className="text-muted">
                    {' '}
                    · было {formatMetricValue(metric, metric.value)}
                  </span>
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
