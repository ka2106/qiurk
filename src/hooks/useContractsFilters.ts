import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { ContractFilters } from '../data/selectors';
import { parseStatusGroup } from '../lib/status';

export function useContractsFilters() {
  const [params, setParams] = useSearchParams();

  const filters: ContractFilters = {
    search: params.get('q') ?? '',
    object: params.get('object') ?? '',
    contractor: params.get('contractor') ?? '',
    status: parseStatusGroup(params.get('status')),
  };

  const patch = useCallback(
    (next: Partial<ContractFilters>) => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);

          if (next.search !== undefined) {
            if (next.search) updated.set('q', next.search);
            else updated.delete('q');
          }
          if (next.object !== undefined) {
            if (next.object) updated.set('object', next.object);
            else updated.delete('object');
          }
          if (next.contractor !== undefined) {
            if (next.contractor) updated.set('contractor', next.contractor);
            else updated.delete('contractor');
          }
          if (next.status !== undefined) {
            if (next.status === 'all') updated.delete('status');
            else updated.set('status', next.status);
          }

          return updated;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const reset = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('q');
        updated.delete('object');
        updated.delete('contractor');
        updated.delete('status');
        return updated;
      },
      { replace: true },
    );
  }, [setParams]);

  return { filters, patch, reset, params, setParams };
}
