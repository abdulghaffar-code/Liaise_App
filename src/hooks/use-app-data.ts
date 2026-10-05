/**
 * Data hooks — thin async loaders with refresh on data-version change.
 * Screens call e.g. `useAsyncData(() => listCustomers({ search }))`.
 */

import { useCallback, useEffect, useState } from 'react';

import { ensureDatabaseReady } from '@/db/client';
import { listCustomerOptions } from '@/db/repositories/customer-repository';
import { listCategories } from '@/db/repositories/expense-repository';
import { useDataStore } from '@/stores/data-store';

export interface AsyncDataResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useAsyncData<T>(loader: () => Promise<T>, deps: readonly unknown[] = []): AsyncDataResult<T> {
  const version = useDataStore((s) => s.version);
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    ensureDatabaseReady()
      .then(loader)
      .then((result) => {
        if (alive) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((e: unknown) => {
        if (alive) {
          setError(e instanceof Error ? e.message : 'Unexpected database error');
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return { data, loading, error, reload };
}

export interface CustomerOption {
  id: number;
  name: string;
  isActive: boolean;
}

export function useCustomerOptions(includeArchived = false) {
  return useAsyncData<CustomerOption[]>(() => listCustomerOptions(includeArchived), [includeArchived]);
}

export function useExpenseCategories() {
  return useAsyncData(() => listCategories(), []);
}
