import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  clearRelatedCache,
  EMPTY_RELATED,
  errorMessage,
  fetchContracts,
  fetchMeta,
  fetchSnapshotIndex,
  fetchSummary,
  loadRelatedData,
  type SnapshotInfo,
} from '../data/source';
import { buildIndices } from '../data/indices';
import type { DogovorRow, QiurkMeta, QiurkSummary, RelatedData } from '../types/qiurk';
import { QiurkDataContext, type LoadState, type QiurkDataValue } from './qiurkDataContext';

export function QiurkDataProvider({ children }: { children: ReactNode }) {
  const [contracts, setContracts] = useState<DogovorRow[]>([]);
  const [related, setRelated] = useState<RelatedData>(EMPTY_RELATED);
  const [meta, setMeta] = useState<QiurkMeta | null>(null);
  const [summary, setSummary] = useState<QiurkSummary | null>(null);
  const [contractsState, setContractsState] = useState<LoadState>('loading');
  const [summaryState, setSummaryState] = useState<LoadState>('loading');
  const [relatedState, setRelatedState] = useState<LoadState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [relatedError, setRelatedError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [snapshots, setSnapshots] = useState<SnapshotInfo[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('qiurk.snapshotDate');
    } catch {
      return null;
    }
  });
  const [excludeCis, setExcludeCis] = useState(() => {
    try {
      return window.localStorage.getItem('qiurk.excludeCis') === '1';
    } catch {
      return false;
    }
  });

  const toggleExcludeCis = useCallback(() => {
    setExcludeCis((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem('qiurk.excludeCis', next ? '1' : '0');
      } catch {
        // localStorage может быть недоступен
      }
      return next;
    });
  }, []);

  const relatedStateRef = useRef<LoadState>('idle');
  const relatedAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetchSnapshotIndex(controller.signal)
      .then((list) => {
        if (!active || controller.signal.aborted) return;
        setSnapshots(list);
        setSelectedDate((previous) => {
          const dates = list.map((item) => item.date);
          if (dates.length === 0) return null;
          if (previous && dates.includes(previous)) return previous;
          return dates[dates.length - 1];
        });
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setSnapshots([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  useEffect(() => {
    if (snapshots === null) return;
    const controller = new AbortController();
    let active = true;

    relatedAbortRef.current?.abort();
    relatedAbortRef.current = null;
    relatedStateRef.current = 'idle';
    clearRelatedCache();

    async function load() {
      setContractsState('loading');
      setSummaryState('loading');
      setRelatedState('idle');
      setRelated(EMPTY_RELATED);
      setContracts([]);
      setSummary(null);
      setError(null);
      setSummaryError(null);
      setRelatedError(null);

      const [contractsResult, metaResult, summaryResult] = await Promise.allSettled([
        fetchContracts(controller.signal, selectedDate),
        fetchMeta(controller.signal, selectedDate),
        fetchSummary(controller.signal, selectedDate),
      ]);
      if (!active || controller.signal.aborted) return;

      if (contractsResult.status === 'fulfilled') {
        setContracts(contractsResult.value);
        setContractsState('ready');
      } else {
        const message = errorMessage(contractsResult.reason);
        setError(message);
        setContractsState('error');
        // Без реестра связанные данные не нужны; не оставляем вечный loading.
        setRelatedError(message);
        setRelatedState('error');
        relatedStateRef.current = 'error';
      }

      setMeta(metaResult.status === 'fulfilled' ? metaResult.value : null);

      if (summaryResult.status === 'fulfilled') {
        setSummary(summaryResult.value);
        setSummaryState('ready');
      } else {
        setSummaryError(errorMessage(summaryResult.reason));
        setSummaryState('error');
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
      relatedAbortRef.current?.abort();
    };
  }, [selectedDate, snapshots]);

  const selectDate = useCallback((date: string) => {
    setSelectedDate(date);
    try {
      window.localStorage.setItem('qiurk.snapshotDate', date);
    } catch {
      // localStorage может быть недоступен
    }
  }, []);

  const ensureRelated = useCallback(async () => {
    if (relatedStateRef.current === 'ready' || relatedStateRef.current === 'loading') return;

    const controller = new AbortController();
    relatedAbortRef.current = controller;
    relatedStateRef.current = 'loading';
    setRelatedState('loading');
    setRelatedError(null);

    try {
      const result = await loadRelatedData(controller.signal, selectedDate);
      if (controller.signal.aborted) return;

      setRelated(result.data);
      if (result.errors.length > 0) {
        setRelatedError(result.errors.join(' · '));
        relatedStateRef.current = 'error';
        setRelatedState('error');
      } else {
        relatedStateRef.current = 'ready';
        setRelatedState('ready');
      }
    } catch (loadError) {
      if (controller.signal.aborted) return;
      setRelatedError(errorMessage(loadError));
      relatedStateRef.current = 'error';
      setRelatedState('error');
    }
  }, [selectedDate]);

  const indices = useMemo(() => buildIndices(contracts, related), [contracts, related]);
  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo<QiurkDataValue>(
    () => ({
      contracts,
      related,
      indices,
      meta,
      summary,
      contractsState,
      summaryState,
      relatedState,
      error,
      summaryError,
      relatedError,
      excludeCis,
      toggleExcludeCis,
      snapshots: snapshots ?? [],
      selectedDate,
      selectDate,
      reload,
      ensureRelated,
    }),
    [
      contracts,
      related,
      indices,
      meta,
      summary,
      contractsState,
      summaryState,
      relatedState,
      error,
      summaryError,
      relatedError,
      excludeCis,
      toggleExcludeCis,
      snapshots,
      selectedDate,
      selectDate,
      reload,
      ensureRelated,
    ],
  );

  return <QiurkDataContext.Provider value={value}>{children}</QiurkDataContext.Provider>;
}
