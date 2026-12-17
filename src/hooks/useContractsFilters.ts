import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import type { ContractFilters } from '../data/selectors';
import { parseStatusGroup } from '../lib/status';

export function useContractsFilters() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();

  const filters: ContractFilters = {
    search: params.get('q') ?? '',
    objects: params.getAll('object').filter(Boolean),
    contractors: params.getAll('contractor').filter(Boolean),
    works: params.getAll('work').filter(Boolean),
    status: parseStatusGroup(params.get('status')),
    dateFrom: params.get('dateFrom') ?? '',
    dateTo: params.get('dateTo') ?? '',
    costFrom: params.get('costFrom') ?? '',
    costTo: params.get('costTo') ?? '',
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
          if (next.objects !== undefined) {
            updated.delete('object');
            for (const value of next.objects) updated.append('object', value);
          }
          if (next.contractors !== undefined) {
            updated.delete('contractor');
            for (const value of next.contractors) updated.append('contractor', value);
          }
          if (next.works !== undefined) {
            updated.delete('work');
            for (const value of next.works) updated.append('work', value);
          }
          if (next.dateFrom !== undefined) {
            if (next.dateFrom) updated.set('dateFrom', next.dateFrom);
            else updated.delete('dateFrom');
          }
          if (next.dateTo !== undefined) {
            if (next.dateTo) updated.set('dateTo', next.dateTo);
            else updated.delete('dateTo');
          }
          if (next.costFrom !== undefined) {
            if (next.costFrom) updated.set('costFrom', next.costFrom);
            else updated.delete('costFrom');
          }
          if (next.costTo !== undefined) {
            if (next.costTo) updated.set('costTo', next.costTo);
            else updated.delete('costTo');
          }
          if (next.status !== undefined) {
            if (next.status === 'active') updated.delete('status');
            else updated.set('status', next.status);
          }

          return updated;
        },
        { replace: true, state: location.state },
      );
    },
    [setParams, location.state],
  );

  const reset = useCallback(() => {
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        updated.delete('q');
        updated.delete('object');
        updated.delete('contractor');
        updated.delete('work');
        updated.delete('dateFrom');
        updated.delete('dateTo');
        updated.delete('costFrom');
        updated.delete('costTo');
        updated.delete('status');
        return updated;
      },
      { replace: true, state: location.state },
    );
  }, [setParams, location.state]);

  return { filters, patch, reset, params, setParams };
}
