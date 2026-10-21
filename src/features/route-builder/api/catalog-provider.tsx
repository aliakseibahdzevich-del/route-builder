import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { ApiError, type ApiClient, type Stop } from '../types';

interface StopsCatalog {
  stops: Stop[];
  status: 'loading' | 'ready' | 'error';
  error: ApiError | null;
  retryAt: number | null;
  reload: () => void;
}

const CatalogContext = createContext<StopsCatalog | undefined>(undefined);

export function StopsCatalogProvider({ children, client }: PropsWithChildren<{ client: ApiClient }>) {
  const [stops, setStops] = useState<Stop[]>([]);
  const [status, setStatus] = useState<StopsCatalog['status']>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const mounted = useRef(false);
  const request = useRef<AbortController | null>(null);
  const deadline = useRef<number | null>(null);
  const updateDeadline = useCallback((at: number | null) => {
    deadline.current = at;
    setRetryAt(at);
  }, []);

  const reload = useCallback(() => {
    if (!mounted.current || request.current || (deadline.current !== null && deadline.current > Date.now())) return;
    const controller = new AbortController();
    request.current = controller;
    const isCurrent = () => mounted.current && request.current === controller;
    updateDeadline(null);
    setStatus('loading');
    setError(null);
    void client.loadStops({
      signal: controller.signal,
      onRetryAt: at => { if (isCurrent()) updateDeadline(at); },
    }).then(items => {
      if (!isCurrent()) return;
      setStops(items);
      setStatus('ready');
    }).catch((cause: unknown) => {
      if (!isCurrent() || controller.signal.aborted) return;
      const failure = cause instanceof ApiError ? cause : new ApiError('network', 'Unable to load stops');
      setError(failure);
      updateDeadline(failure.retryAt ?? null);
      setStatus('error');
    }).finally(() => {
      if (isCurrent()) request.current = null;
    });
  }, [client, updateDeadline]);

  useEffect(() => {
    mounted.current = true;
    reload();
    return () => {
      mounted.current = false;
      const controller = request.current;
      request.current = null;
      controller?.abort();
    };
  }, [reload]);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setTimeout(() => updateDeadline(null), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt, updateDeadline]);

  const value = useMemo(() => ({ stops, status, error, retryAt, reload }), [stops, status, error, retryAt, reload]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useStopsCatalog(): StopsCatalog {
  const value = useContext(CatalogContext);
  if (value === undefined) throw new Error('useStopsCatalog must be used within StopsCatalogProvider');
  return value;
}
