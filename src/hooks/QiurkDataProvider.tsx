import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EMPTY_RELATED, errorMessage, fetchContracts, fetchMeta, loadRelatedData } from '../data/source';
import { buildIndices } from '../data/indices';
import type { DogovorRow, QiurkMeta, RelatedData } from '../types/qiurk';
import { QiurkDataContext, type LoadState, type QiurkDataValue } from './qiurkDataContext';

export function QiurkDataProvider({ children }: { children: ReactNode }) {
  const [contracts, setContracts] = useState<DogovorRow[]>([]);
  const [related, setRelated] = useState<RelatedData>(EMPTY_RELATED);
  const [meta, setMeta] = useState<QiurkMeta | null>(null);
  const [contractsState, setContractsState] = useState<LoadState>('loading');
  const [relatedState, setRelatedState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [relatedError, setRelatedError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setContractsState('loading');
      setRelatedState('loading');
      setError(null);
      setRelatedError(null);

      try {
        const [contractsData, metaData] = await Promise.all([
          fetchContracts(controller.signal),
          fetchMeta(controller.signal).catch(() => null),
        ]);
        if (!active) return;

        setContracts(contractsData);
        setMeta(metaData);
        setContractsState('ready');
      } catch (loadError) {
        if (!active || controller.signal.aborted) return;
        setError(errorMessage(loadError));
        setContractsState('error');
        return;
      }

      try {
        const result = await loadRelatedData(controller.signal);
        if (!active) return;

        setRelated(result.data);
        if (result.errors.length > 0) {
          setRelatedError(result.errors.join(' · '));
          setRelatedState('error');
        } else {
          setRelatedState('ready');
        }
      } catch (loadError) {
        if (!active || controller.signal.aborted) return;
        setRelatedError(errorMessage(loadError));
        setRelatedState('error');
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  const indices = useMemo(() => buildIndices(contracts, related), [contracts, related]);
  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo<QiurkDataValue>(
    () => ({
      contracts,
      related,
      indices,
      meta,
      contractsState,
      relatedState,
      error,
      relatedError,
      reload,
    }),
    [contracts, related, indices, meta, contractsState, relatedState, error, relatedError, reload],
  );

  return <QiurkDataContext.Provider value={value}>{children}</QiurkDataContext.Provider>;
}
