import { rawStop, rawStops24, stop } from '../fixtures/stops';
import { ApiError, createApiClient } from '@/features/route-builder/api/client';
import { normalizeStops } from '@/features/route-builder/api/normalize';

function response(status: number, payload: unknown, headers?: Record<string, string>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function fetchMock() {
  return jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>();
}

describe('stop normalization', () => {
  it('keeps required contact fields and ignores unused wire data', () => {
    expect(normalizeStops({ items: [{ ...rawStop, notes: { unused: true } }] })).toEqual([stop]);
  });

  it.each([6, '6'])('normalizes positive integer limit %p', (packages_max) => {
    expect(normalizeStops({ items: [{ ...rawStop, packages_max }] })[0].packagesMax).toBe(6);
  });

  it.each([null, undefined, '', ' ', 'invalid', 0, -1, 1.5, true, {}, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'uses an unknown limit for %p', (packages_max) => {
      expect(normalizeStops({ items: [{ ...rawStop, packages_max }] })[0].packagesMax).toBeNull();
    },
  );

  it('normalizes null and empty lists', () => {
    expect(normalizeStops({ items: null })).toEqual([]);
    expect(normalizeStops({ items: [] })).toEqual([]);
  });

  it('keeps only the first stop for an id', () => {
    expect(normalizeStops({ items: [rawStop, { ...rawStop, name: 'Duplicate' }] })).toEqual([stop]);
  });

  it('loads all 24 current mock stops including the numeric name', () => {
    const stops = normalizeStops({ items: rawStops24, total: 25, total_pages: 0, has_more: true });
    expect(stops).toHaveLength(24);
    expect(stops[19]).toEqual({ id: 'stp_1019', name: '24/7 Pharmacy', address: '12 Trade St, Eastvale', phone: '020-7946-0808', packagesMax: 9 });
  });

  it.each([null, [], {}, { items: {} }, { items: [null] }, { items: [{ ...rawStop, id: 1 }] }, { items: [{ ...rawStop, name: '' }] }, { items: [{ ...rawStop, address: null }] }, { items: [{ ...rawStop, phone: undefined }] }])(
    'rejects invalid response shape %p with a typed error', (payload) => {
      expect(() => normalizeStops(payload)).toThrow(ApiError);
      try { normalizeStops(payload); } catch (error) {
        expect(error).toMatchObject({ kind: 'invalid-response' });
      }
    },
  );
});

describe('GET stops transport', () => {
  it('requests one fixed page and ignores misleading pagination', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(200, { items: [rawStop], has_more: true }));
    await expect(createApiClient('http://localhost:4000///', fetcher).loadStops()).resolves.toEqual([stop]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('http://localhost:4000/v1/stops?page=1&page_size=50', expect.objectContaining({ method: 'GET', signal: expect.any(AbortSignal) }));
  });

  it.each(['', '{bad json', 'null', '{}'])('rejects empty or malformed successful body %p', async (body) => {
    const fetcher = fetchMock().mockResolvedValue(new Response(body, { status: 200 }));
    await expect(createApiClient('http://localhost:4000', fetcher).loadStops()).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('distinguishes a valid empty list from an invalid body', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(200, { items: null }));
    await expect(createApiClient('http://localhost:4000', fetcher).loadStops()).resolves.toEqual([]);
  });
});

describe('GET retry and cancellation policy', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(new Date('2026-10-21T12:00:00Z')); });
  afterEach(() => { jest.useRealTimers(); });

  it('honors Retry-After seconds on 503 before the second request', async () => {
    const fetcher = fetchMock().mockResolvedValueOnce(response(503, {}, { 'Retry-After': '2' }))
      .mockResolvedValue(response(200, { items: [rawStop] }));
    const onRetryAt = jest.fn();
    const result = createApiClient('http://localhost:4000', fetcher).loadStops({ onRetryAt });
    await jest.advanceTimersByTimeAsync(0);
    expect(onRetryAt).toHaveBeenLastCalledWith(Date.now() + 2000);
    await jest.advanceTimersByTimeAsync(1999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual([stop]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(onRetryAt).toHaveBeenLastCalledWith(null);
  });

  it('honors an HTTP-date on 429', async () => {
    const fetcher = fetchMock().mockResolvedValueOnce(response(429, {}, { 'Retry-After': 'Wed, 21 Oct 2026 12:00:03 GMT' }))
      .mockResolvedValue(response(200, { items: [] }));
    const result = createApiClient('http://localhost:4000', fetcher).loadStops();
    await jest.advanceTimersByTimeAsync(2999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each([undefined, 'invalid', '-2'])('backs off for 1 then 2 seconds without valid Retry-After %p', async (header) => {
    const fetcher = fetchMock().mockImplementation(async () => response(500, {}, header ? { 'Retry-After': header } : undefined));
    const result = createApiClient('http://localhost:4000', fetcher).loadStops();
    const failure = expect(result).rejects.toMatchObject({ kind: 'http', status: 500 });
    await jest.advanceTimersByTimeAsync(999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1999);
    expect(fetcher).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1);
    await failure;
    await jest.advanceTimersByTimeAsync(30000);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('returns the last Retry-After deadline after the third failure', async () => {
    const fetcher = fetchMock().mockImplementation(async () => response(503, {}, { 'Retry-After': '2' }));
    const result = createApiClient('http://localhost:4000', fetcher).loadStops();
    const failure = expect(result).rejects.toMatchObject({ kind: 'http', status: 503, retryAt: Date.now() + 6000 });
    await jest.advanceTimersByTimeAsync(4000);
    await failure;
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('does not retry a validation failure and exposes server fields', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(422, { error: 'validation_failed', fields: { stops: 'required' } }));
    await expect(createApiClient('http://localhost:4000', fetcher).loadStops()).rejects.toMatchObject({ kind: 'http', status: 422, fields: { stops: 'required' } });
    await jest.advanceTimersByTimeAsync(30000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does not retry a network failure', async () => {
    const fetcher = fetchMock().mockRejectedValue(new TypeError('Network request failed'));
    await expect(createApiClient('http://localhost:4000', fetcher).loadStops()).rejects.toMatchObject({ kind: 'network' });
    await jest.advanceTimersByTimeAsync(30000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('times out a GET at 10 seconds and does not retry', async () => {
    const fetcher = fetchMock().mockImplementation(() => new Promise(() => {}));
    const result = createApiClient('http://localhost:4000', fetcher).loadStops();
    const failure = expect(result).rejects.toMatchObject({ kind: 'timeout' });
    await jest.advanceTimersByTimeAsync(9999);
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await failure;
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(true);
    await jest.advanceTimersByTimeAsync(30000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('cancels retry waiting without making another request', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(503, {}, { 'Retry-After': '2' }));
    const controller = new AbortController();
    const result = createApiClient('http://localhost:4000', fetcher).loadStops({ signal: controller.signal });
    const failure = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    await jest.advanceTimersByTimeAsync(0);
    controller.abort();
    await failure;
    await jest.advanceTimersByTimeAsync(30000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('cancels an in-flight request and does not send an already aborted request', async () => {
    const fetcher = fetchMock().mockImplementation(() => new Promise(() => {}));
    const controller = new AbortController();
    const client = createApiClient('http://localhost:4000', fetcher);
    const result = client.loadStops({ signal: controller.signal });
    const failure = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await failure;
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(true);
    await expect(client.loadStops({ signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('POST route creation', () => {
  const selected = [
    { stop, packages: 2, instructions: 'Enter from parking' },
    { stop: { ...stop, id: 'stp_1019' }, packages: 1, instructions: 'Ring bell' },
  ];
  const created = {
    id: 'rt_2000', status: 'draft', stops: [
      { stop_id: 'stp_1002', packages: 2, instructions: 'Enter from parking' },
      { stop_id: 'stp_1019', packages: 1, instructions: 'Ring bell' },
    ],
  };
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(new Date('2026-10-21T12:00:00Z')); });
  afterEach(() => { jest.useRealTimers(); });

  it('sends only wire fields in selection order and returns a confirmed 201 route', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(201, created));
    const before = JSON.stringify(selected);
    await expect(createApiClient('http://localhost:4000/', fetcher).createRoute(selected)).resolves.toEqual(created);
    expect(fetcher).toHaveBeenCalledWith('http://localhost:4000/v1/routes', expect.objectContaining({
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: expect.any(AbortSignal),
      body: '{"stops":[{"stop_id":"stp_1002","packages":2,"instructions":"Enter from parking"},{"stop_id":"stp_1019","packages":1,"instructions":"Ring bell"}]}',
    }));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(selected)).toBe(before);
  });

  it('does not retry a 503 even with Retry-After', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(503, {}, { 'Retry-After': '2' }));
    const before = JSON.stringify(selected);
    await expect(createApiClient('http://localhost:4000', fetcher).createRoute(selected)).rejects.toMatchObject({ kind: 'http', status: 503, retryAt: Date.now() + 2000 });
    await jest.advanceTimersByTimeAsync(60000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(selected)).toBe(before);
  });

  it('times out after 15 seconds and never retries POST', async () => {
    const fetcher = fetchMock().mockImplementation(() => new Promise(() => {}));
    const result = createApiClient('http://localhost:4000', fetcher).createRoute(selected);
    const failure = expect(result).rejects.toMatchObject({ kind: 'timeout' });
    await jest.advanceTimersByTimeAsync(14999);
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await failure;
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(true);
    await jest.advanceTimersByTimeAsync(60000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('applies the timeout while the response body is still loading', async () => {
    const pending = response(201, created);
    jest.spyOn(pending, 'json').mockImplementation(() => new Promise(() => {}));
    const fetcher = fetchMock().mockResolvedValue(pending);
    const result = createApiClient('http://localhost:4000', fetcher).createRoute(selected);
    const failure = expect(result).rejects.toMatchObject({ kind: 'timeout' });
    await jest.advanceTimersByTimeAsync(15000);
    await failure;
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('exposes 429 cooldown to the caller without retrying', async () => {
    const fetcher = fetchMock().mockResolvedValue(response(429, {}, { 'Retry-After': 'Wed, 21 Oct 2026 12:00:03 GMT' }));
    await expect(createApiClient('http://localhost:4000', fetcher).createRoute(selected)).rejects.toMatchObject({ kind: 'http', status: 429, retryAt: Date.now() + 3000 });
    await jest.advanceTimersByTimeAsync(60000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([null, {}, { ...created, id: '' }, { ...created, status: 'sent' }, { ...created, stops: null }, { ...created, stops: [] }, { ...created, stops: [{ stop_id: 3, packages: 1, instructions: 'x' }] }, { ...created, stops: [{ stop_id: 'stp_1002', packages: 1.5, instructions: 'x' }] }, { ...created, stops: [{ stop_id: 'stp_1002', packages: 0, instructions: 'x' }] }, { ...created, stops: [{ stop_id: 'stp_1002', packages: 1, instructions: null }] }])(
    'does not confirm malformed 201 response %p', async (payload) => {
      const fetcher = fetchMock().mockResolvedValue(response(201, payload));
      await expect(createApiClient('http://localhost:4000', fetcher).createRoute(selected)).rejects.toMatchObject({ kind: 'invalid-response' });
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it.each([200, 202, 204, 302])('treats unexpected POST status %s as an invalid confirmation, never a confirmed rejection', async (status) => {
    const fetcher = fetchMock().mockResolvedValue(new Response(status === 204 ? null : JSON.stringify(created), { status }));
    await expect(createApiClient('http://localhost:4000', fetcher).createRoute(selected)).rejects.toMatchObject({ kind: 'invalid-response', status });
    await jest.advanceTimersByTimeAsync(60000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed successful JSON body', async () => {
    const fetcher = fetchMock().mockResolvedValue(new Response('{bad', { status: 201 }));
    await expect(createApiClient('http://localhost:4000', fetcher).createRoute(selected)).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('passes cancellation to POST and releases its timeout', async () => {
    const fetcher = fetchMock().mockImplementation(() => new Promise(() => {}));
    const controller = new AbortController();
    const result = createApiClient('http://localhost:4000', fetcher).createRoute(selected, controller.signal);
    const failure = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await failure;
    expect((fetcher.mock.calls[0][1]?.signal as AbortSignal).aborted).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });
});
