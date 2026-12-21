import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeftRight, ArrowRight, CalendarDays, X } from 'lucide-react';
import { buildIndices } from '../../data/indices';
import { fetchSnapshotDataset, type SnapshotDataset } from '../../data/source';
import { QiurkDataContext, type QiurkDataValue } from '../../hooks/qiurkDataContext';
import { useQiurkData } from '../../hooks/useQiurkData';
import type { CardMetric } from '../../lib/cardSnapshotMetrics';
import { cn } from '../../lib/cn';
import { formatMoney, formatNumber, formatSnapshotDate } from '../../lib/format';
import type { SnapshotDiffs } from '../../lib/snapshotCompare';
import { DatePicker } from '../ui/DatePicker';
import { CardSnapshotChanges } from './CardSnapshotChanges';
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

  const latestDate = snapshot.dates[snapshot.dates.length - 1] ?? null;
  const otherDates = snapshot.dates.filter((date) => date !== snapshot.date);
  const suggestedCompare =
    snapshot.dates.filter((date) => snapshot.date && date < snapshot.date).at(-1) ??
    otherDates[0] ??
    snapshot.dates[0];

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2/30 px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-meta font-medium text-muted">
        <CalendarDays size={14} />
        Значения карточки на
      </span>
      <DatePicker
        value={snapshot.date ?? ''}
        onChange={(date) => {
          if (date) snapshot.setDate(date);
        }}
        availableDates={snapshot.dates}
        todayDate={latestDate ?? undefined}
        clearable={false}
        formatValue={(date) => formatSnapshotDate(date, latestDate)}
        ariaLabel="Дата значений в карточке"
        className="w-[132px]"
        triggerClassName="h-8 w-[132px] cursor-pointer rounded-lg border border-line bg-surface px-2 text-meta font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
      />

      {snapshot.dates.length > 1 ? (
        snapshot.compareDate === null ? (
          <button
            type="button"
            onClick={() => snapshot.setCompareDate(suggestedCompare)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-meta font-medium text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeftRight size={13} />
            Сравнить с датой
          </button>
        ) : snapshot.date ? (
          <span className="inline-flex flex-wrap items-center gap-1.5 text-meta text-muted">
            {snapshot.date <= snapshot.compareDate ? (
              <>
                <span>Значения карточки на</span>
                <DatePicker
                  value={snapshot.date}
                  onChange={(date) => {
                    if (date) snapshot.setDate(date);
                  }}
                  availableDates={snapshot.dates}
                  todayDate={latestDate ?? undefined}
                  clearable={false}
                  formatValue={(date) => formatSnapshotDate(date, latestDate)}
                  ariaLabel="Дата значений в карточке"
                  className="w-[132px]"
                  triggerClassName="h-8 w-[132px] cursor-pointer rounded-lg border border-line bg-surface px-2 text-meta font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                />
                <ArrowRight size={13} />
                <span>Сравнить с</span>
                <DatePicker
                  value={snapshot.compareDate}
                  onChange={(date) => {
                    if (date) snapshot.setCompareDate(date);
                  }}
                  availableDates={snapshot.dates}
                  todayDate={latestDate ?? undefined}
                  clearable={false}
                  formatValue={(date) => formatSnapshotDate(date, latestDate)}
                  ariaLabel="Дата для сравнения"
                  className="w-[132px]"
                  triggerClassName="h-8 w-[132px] cursor-pointer rounded-lg border border-line bg-surface px-2 text-meta font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                />
              </>
            ) : (
              <>
                <span>Сравнить с</span>
                <DatePicker
                  value={snapshot.compareDate}
                  onChange={(date) => {
                    if (date) snapshot.setCompareDate(date);
                  }}
                  availableDates={snapshot.dates}
                  todayDate={latestDate ?? undefined}
                  clearable={false}
                  formatValue={(date) => formatSnapshotDate(date, latestDate)}
                  ariaLabel="Дата для сравнения"
                  className="w-[132px]"
                  triggerClassName="h-8 w-[132px] cursor-pointer rounded-lg border border-line bg-surface px-2 text-meta font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                />
                <ArrowRight size={13} />
                <span>Значения карточки на</span>
                <DatePicker
                  value={snapshot.date}
                  onChange={(date) => {
                    if (date) snapshot.setDate(date);
                  }}
                  availableDates={snapshot.dates}
                  todayDate={latestDate ?? undefined}
                  clearable={false}
                  formatValue={(date) => formatSnapshotDate(date, latestDate)}
                  ariaLabel="Дата значений в карточке"
                  className="w-[132px]"
                  triggerClassName="h-8 w-[132px] cursor-pointer rounded-lg border border-line bg-surface px-2 text-meta font-medium text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
                />
              </>
            )}
            <button
              type="button"
              aria-label="Скрыть сравнение"
              onClick={() => snapshot.setCompareDate(null)}
              className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <X size={13} />
            </button>
          </span>
        ) : null
      ) : null}

      {snapshot.loading ? (
        <span className="text-meta text-muted">Загрузка снимка…</span>
      ) : null}
      {snapshot.compareLoading ? (
        <span className="text-meta text-muted">Загрузка даты сравнения…</span>
      ) : null}
      {snapshot.error ? (
        <span className="text-meta text-danger">{snapshot.error}</span>
      ) : null}
      {snapshot.compareError ? (
        <span className="text-meta text-danger">{snapshot.compareError}</span>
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
  changes,
  onOpenContract,
}: {
  baseMetrics: readonly CardMetric[];
  compareMetrics: readonly CardMetric[];
  baseDate: string;
  compareDate: string;
  changes?: SnapshotDiffs | null;
  onOpenContract?: (idA: number, idH: number) => void;
}) {
  const snapshot = useCardSnapshot();
  const latestDate = snapshot.dates[snapshot.dates.length - 1] ?? null;
  const [olderDate, newerDate] =
    baseDate <= compareDate ? [baseDate, compareDate] : [compareDate, baseDate];
  const compareByKey = new Map(compareMetrics.map((metric) => [metric.key, metric.value]));
  const hasChanges = baseMetrics.some(
    (metric) => (compareByKey.get(metric.key) ?? 0) !== metric.value,
  );
  const hasDetailedChanges = Boolean(
    changes &&
      [changes.contracts, changes.ks2, changes.upd, changes.oplaty].some(
        (diff) => diff.added.length + diff.removed.length + diff.changed.length > 0,
      ),
  );

  return (
    <div className="mb-4 rounded-xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-meta font-semibold uppercase tracking-label text-muted">
          Сравнение с датой
        </p>
        <p className="text-meta text-muted">
          {formatSnapshotDate(olderDate, latestDate)} → {formatSnapshotDate(newerDate, latestDate)}
        </p>
      </div>
      {!hasChanges && !hasDetailedChanges ? (
        <p className="mt-2 text-xs text-muted">
          Показатели и записи карточки не изменились.
        </p>
      ) : (
        <>
          {hasChanges ? (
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
                    <p className="truncate text-meta font-semibold uppercase tracking-label text-muted">
                      {metric.label}
                    </p>
                    <p className="mt-0.5 text-control font-semibold tabular-nums text-ink">
                      {formatMetricValue(metric, compareValue)}
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 text-meta tabular-nums',
                        metricDeltaTone(delta),
                      )}
                    >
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
          ) : (
            <p className="mt-2 text-xs text-muted">Показатели карточки не изменились.</p>
          )}
          {hasDetailedChanges && changes ? (
            <CardSnapshotChanges changes={changes} onOpenContract={onOpenContract} />
          ) : null}
        </>
      )}
    </div>
  );
}
