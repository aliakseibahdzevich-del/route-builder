import { ApiError, type ApiClient, type LoadStopsOptions } from '../types';
import { isRecord, isRequiredString, normalizeStops } from './normalize';

export { ApiError } from '../types';
export type { ApiClient } from '../types';

function abortError() {
  const error = new Error('Request aborted');
  error.name = 'AbortError';
  return error;
}

function retryDeadline(header: string | null): number | undefined {
  if (header === null) return undefined;
  const value = header.trim();
  if (/^\d+$/.test(value)) {
    const at = Date.now() + Number(value) * 1000;
    return Number.isSafeInteger(at) ? at : undefined;
  }
  if (!/^[A-Za-z]{3},? /.test(value)) return undefined;
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(Date.now(), at) : undefined;
}

function waitUntil(at: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const cancel = () => { clearTimeout(timer); reject(abortError()); };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }, Math.max(0, at - Date.now()));
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

export function createApiClient(baseUrl: string, fetcher: typeof fetch = fetch): ApiClient {
  const root = baseUrl.replace(/\/+$/, '');

  async function request(path: string, init: RequestInit, timeout: number, status: number, signal?: AbortSignal): Promise<unknown> {
    if (signal?.aborted) throw abortError();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel: () => void = () => {};
    const interrupted = new Promise<never>((_, reject) => {
      cancel = () => { reject(abortError()); controller.abort(); };
      signal?.addEventListener('abort', cancel, { once: true });
      timer = setTimeout(() => {
        reject(new ApiError('timeout', 'Request timed out'));
        controller.abort();
      }, timeout);
    });
    const operation = async () => {
      let response: Response;
      try {
        response = await fetcher(`${root}${path}`, { ...init, signal: controller.signal });
      } catch {
        throw new ApiError('network', 'Network request failed');
      }
      // Only the contracted status confirms success. Other non-error statuses
      // (including redirects) cannot establish whether a POST wrote the route.
      if (response.status !== status && response.status < 400) {
        throw new ApiError('invalid-response', `Unexpected HTTP ${response.status}`, response.status);
      }
      let payload: unknown;
      try { payload = await response.json(); } catch {
        if (response.status === status) throw new ApiError('invalid-response', 'Invalid JSON response');
      }
      if (response.status !== status) {
        const fields = isRecord(payload) && isRecord(payload.fields)
          && Object.values(payload.fields).every((value) => typeof value === 'string')
          ? payload.fields as Record<string, string> : undefined;
        throw new ApiError('http', `HTTP ${response.status}`, response.status,
          retryDeadline(response.headers.get('Retry-After')), fields);
      }
      return payload;
    };
    try { return await Promise.race([interrupted, operation()]); } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  return {
    async createRoute(stops, signal) {
      const payload = await request('/v1/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stops: stops.map(({ stop, packages, instructions }) => ({
          stop_id: stop.id, packages, instructions,
        })) }),
      }, 15000, 201, signal);
      if (!isRecord(payload) || !isRequiredString(payload.id) || payload.status !== 'draft'
        || !Array.isArray(payload.stops) || payload.stops.length === 0) {
        throw new ApiError('invalid-response', 'Invalid created route');
      }
      const savedStops = payload.stops.map((stop) => {
        if (!isRecord(stop) || !isRequiredString(stop.stop_id)
          || typeof stop.packages !== 'number' || !Number.isSafeInteger(stop.packages)
          || stop.packages < 1 || typeof stop.instructions !== 'string') {
          throw new ApiError('invalid-response', 'Invalid created route stop');
        }
        return { stop_id: stop.stop_id, packages: stop.packages, instructions: stop.instructions };
      });
      return { id: payload.id, status: 'draft', stops: savedStops };
    },
    async loadStops({ signal, onRetryAt }: LoadStopsOptions = {}) {
      for (let attempt = 0; ; attempt++) {
        try {
          return normalizeStops(await request('/v1/stops?page=1&page_size=50', { method: 'GET' }, 10000, 200, signal));
        } catch (error) {
          if (!(error instanceof ApiError) || error.kind !== 'http'
            || ![500, 503, 429].includes(error.status ?? 0) || attempt === 2) throw error;
          const at = error.retryAt ?? Date.now() + (attempt + 1) * 1000;
          onRetryAt?.(at);
          try { await waitUntil(at, signal); } finally { onRetryAt?.(null); }
        }
      }
    },
  };
}
