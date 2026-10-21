import type { PropsWithChildren } from 'react';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { router } from 'expo-router';

import RootLayout from '@/app/_layout';
import Instructions from '@/app/instructions';
import Stops from '@/app/index';
import { createApiClient } from '@/features/route-builder/api/client';
import { RouteDraftProvider, useRouteDraft } from '@/features/route-builder/state/draft-provider';
import type { RouteDraft } from '@/features/route-builder/types';
import type { SubmissionState } from '@/features/route-builder/state/use-route-submission';
import { rawStop, sova } from '../fixtures/stops';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
const response = (status: number, body: unknown, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const created = { id: 'route-123', status: 'draft', stops: [{ stop_id: sova.id, packages: 1, instructions: 'Ring twice' }] };
const previousFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = previousFetch; jest.useRealTimers(); });

async function setupProvider() {
  const pending = deferred<Response>();
  const fetcher = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockReturnValue(pending.promise);
  const client = createApiClient('http://test', fetcher);
  const wrapper = ({ children }: PropsWithChildren) => <RouteDraftProvider client={client}>{children}</RouteDraftProvider>;
  const renders: { draft: RouteDraft; submission: SubmissionState }[] = [];
  const hook = await renderHook(() => {
    const value = useRouteDraft();
    renders.push({ draft: value.draft, submission: value.submission });
    return value;
  }, { wrapper });
  await act(() => {
    hook.result.current.dispatch({ type: 'selectStop', stop: sova });
    hook.result.current.dispatch({ type: 'setInstructions', stopId: sova.id, text: 'Ring twice' });
  });
  return { ...hook, pending, fetcher, renders };
}

it('double press submits once before render and freezes exact ordered input against same-turn mutations', async () => {
  const { result, pending, fetcher } = await setupProvider();
  await act(() => {
    result.current.dispatch({ type: 'selectStop', stop: { ...sova, id: 'second' } });
    result.current.dispatch({ type: 'setPackages', stopId: 'second', packages: 3 });
    result.current.dispatch({ type: 'setInstructions', stopId: 'second', text: '  Side door\n' });
  });
  await act(() => {
    void result.current.submit();
    void result.current.submit();
    result.current.dispatch({ type: 'setInstructions', stopId: sova.id, text: 'Changed' });
    result.current.dispatch({ type: 'reset' });
    result.current.startNewRoute();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  expect(result.current.draft.stops).toHaveLength(2);
  expect(result.current.draft.stops[0].instructions).toBe('Ring twice');
  expect(fetcher.mock.calls[0][0]).toBe('http://test/v1/routes');
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual({ stops: [
    { stop_id: sova.id, packages: 1, instructions: 'Ring twice' },
    { stop_id: 'second', packages: 3, instructions: '  Side door\n' },
  ] });
  await act(() => pending.resolve(response(201, created)));
});

it('invalid draft never creates a POST', async () => {
  const { result, fetcher } = await setupProvider();
  await act(() => result.current.dispatch({ type: 'clearInstructions', stopId: sova.id }));
  await act(() => result.current.submit());
  expect(fetcher).not.toHaveBeenCalled();
});

it('success latch prevents another POST and edits before the success render; reset clears both atomically', async () => {
  const { result, pending, fetcher, renders } = await setupProvider();
  const api = result.current;
  await act(async () => {
    const first = api.submit();
    pending.resolve(response(201, created));
    await first;
    expect(result.current.submission.status).toBe('idle');
    api.dispatch({ type: 'removeStop', stopId: sova.id });
    await api.submit();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  expect(result.current.submission.route?.id).toBe('route-123');
  expect(result.current.draft.stops).toHaveLength(1);
  const resetRender = renders.length;
  await act(async () => {
    result.current.startNewRoute();
    await result.current.submit();
  });
  expect(result.current.submission).toEqual({ status: 'idle', route: null, error: null, outcomeUnknown: false, retryAt: null });
  expect(result.current.draft).toEqual({ mode: 'multi', stops: [] });
  expect(renders.slice(resetRender).every(value => value.submission.status === 'idle' && value.draft.stops.length === 0)).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(async () => {
    result.current.dispatch({ type: 'selectStop', stop: sova });
    result.current.dispatch({ type: 'setInstructions', stopId: sova.id, text: 'New route' });
    await result.current.submit();
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string)).toEqual({ stops: [{ stop_id: sova.id, packages: 1, instructions: 'New route' }] });
});

it('422 preserves draft and allows explicit retry', async () => {
  const { result, pending, fetcher } = await setupProvider();
  await act(async () => {
    const work = result.current.submit(); pending.resolve(response(422, { fields: { stops: 'Stop unavailable' } })); await work;
  });
  expect(result.current.submission.outcomeUnknown).toBe(false);
  expect(result.current.submission.error?.fields?.stops).toBe('Stop unavailable');
  expect(result.current.draft.stops[0].instructions).toBe('Ring twice');
  await act(() => result.current.submit());
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each(['network', 'timeout', '503', 'invalid'] as const)('%s has unknown outcome and never retries on a timer', async kind => {
  const { result, pending, fetcher } = await setupProvider();
  jest.useFakeTimers();
  await act(async () => {
    const work = result.current.submit();
    if (kind === 'network') pending.reject(new Error('offline'));
    else if (kind === 'timeout') await jest.advanceTimersByTimeAsync(15000);
    else pending.resolve(kind === '503' ? response(503, {}) : response(201, {}));
    await work;
  });
  expect(result.current.submission.outcomeUnknown).toBe(true);
  expect(result.current.draft.stops[0].instructions).toBe('Ring twice');
  await act(() => jest.advanceTimersByTimeAsync(60000));
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it.each([200, 202, 204, 302])('POST %s preserves the provider draft with unknown outcome and never retries automatically', async status => {
  const { result, pending, fetcher } = await setupProvider();
  jest.useFakeTimers();
  await act(async () => {
    const work = result.current.submit();
    pending.resolve(new Response(status === 204 ? null : JSON.stringify(created), { status }));
    await work;
  });
  expect(result.current.submission.status).toBe('error');
  expect(result.current.submission.outcomeUnknown).toBe(true);
  expect(result.current.submission.route).toBeNull();
  expect(result.current.draft.stops[0]).toEqual({ stop: sova, packages: 1, instructions: 'Ring twice' });
  await act(() => jest.advanceTimersByTimeAsync(60000));
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('429 blocks explicit retries until Retry-After and does not POST on cooldown expiry', async () => {
  const { result, pending, fetcher } = await setupProvider();
  jest.useFakeTimers();
  await act(async () => {
    const work = result.current.submit(); pending.resolve(response(429, {}, { 'Retry-After': '30' })); await work;
  });
  expect(result.current.submission.retryAt).toBe(Date.now() + 30000);
  await act(() => result.current.submit());
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(() => jest.advanceTimersByTimeAsync(30000));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(() => result.current.submit());
  expect(fetcher).toHaveBeenCalledTimes(2);
});

async function setupScreen() {
  const pending = deferred<Response>();
  const fetcher = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockImplementation((_url, init) =>
    init?.method === 'POST' ? pending.promise : Promise.resolve(response(200, { items: [rawStop] })));
  globalThis.fetch = fetcher;
  const view = await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions });
  await fireEvent.press(await screen.findByRole('checkbox', { name: /Sova/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue (1 stop)' }));
  await fireEvent.changeText(await screen.findByLabelText('Instructions for Sova Studio Gallery'), 'Ring twice');
  return { view, pending, fetcher };
}

it('two Finish accessibility clicks in one act send one POST before either can rerender', async () => {
  const { pending, fetcher } = await setupScreen();
  const finish = screen.getByRole('button', { name: 'Finish instructions' });
  await act(() => {
    // React Native Pressability routes accessibility clicks to onPress. Invoke
    // both native handlers synchronously, without fireEvent's separate acts.
    const event = { nativeEvent: {}, currentTarget: finish, target: finish };
    finish.props.onClick(event);
    finish.props.onClick(event);
    expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  });
  await act(() => pending.resolve(response(201, created)));
  expect(await screen.findByText('Route created')).toBeVisible();
});

it('pending POST locks editing and UI/root back navigation, then success offers atomic Start new route', async () => {
  const { view, pending, fetcher } = await setupScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getByLabelText('Instructions for Sova Studio Gallery')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Back to Stops' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Stops' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: /Sova/, includeHiddenElements: true })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Continue (1 stop)', includeHiddenElements: true })).toBeDisabled();
  await act(() => router.back());
  expect(view.getPathname()).toBe('/instructions');
  await act(() => pending.resolve(response(201, created)));
  expect(await screen.findByText('Route created')).toBeVisible();
  expect(screen.getByText('route-123')).toBeVisible();
  await act(() => router.back());
  expect(view.getPathname()).toBe('/instructions');
  expect(screen.getByRole('button', { name: 'Start new route' })).toBeVisible();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Start new route' }));
  await waitFor(() => expect(view.getPathname()).toBe('/'));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
});

it('unknown outcome shows deliberate Retry anyway; confirmed 422 shows stops error beside Finish', async () => {
  const { pending, fetcher } = await setupScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => pending.resolve(response(503, {})));
  expect(await screen.findByText('Route creation could not be confirmed. Retrying may create a duplicate.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Retry anyway' })).toBeEnabled();
  fetcher.mockImplementation(async () => response(422, { fields: { stops: 'Stop unavailable' } }));
  await fireEvent.press(screen.getByRole('button', { name: 'Retry anyway' }));
  expect(await screen.findByText('Stop unavailable')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Retry anyway' })).toBeNull();
  expect(screen.getByDisplayValue('Ring twice')).toBeVisible();
});

it.each([200, 202, 204, 302])('POST %s shows duplicate warning and sends again only on manual Retry anyway', async status => {
  const { pending, fetcher } = await setupScreen();
  jest.useFakeTimers();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => pending.resolve(new Response(status === 204 ? null : JSON.stringify(created), { status })));
  expect(screen.getByText('Route creation could not be confirmed. Retrying may create a duplicate.')).toBeVisible();
  expect(screen.queryByText('Route was not created. Check your details and try again.')).toBeNull();
  expect(screen.queryByText('Route created')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Finish instructions' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Retry anyway' })).toBeEnabled();
  expect(screen.getByDisplayValue('Ring twice')).toBeVisible();
  await act(() => jest.advanceTimersByTimeAsync(60000));
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);

  fetcher.mockImplementation(async () => response(201, created));
  await fireEvent.press(screen.getByRole('button', { name: 'Retry anyway' }));
  expect(screen.getByText('Route created')).toBeVisible();
  expect(screen.getByText('route-123')).toBeVisible();
  const posts = fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(posts).toHaveLength(2);
  expect(JSON.parse(posts[1][1]!.body as string)).toEqual({ stops: [{ stop_id: sova.id, packages: 1, instructions: 'Ring twice' }] });
});

it('429 disables the visible retry until cooldown expires without sending automatically', async () => {
  const { pending, fetcher } = await setupScreen();
  jest.useFakeTimers();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => pending.resolve(response(429, {}, { 'Retry-After': '30' })));
  expect(screen.getByRole('button', { name: 'Finish instructions' })).toBeDisabled();
  expect(screen.getByText('Please wait before retrying.')).toBeVisible();
  await act(() => jest.advanceTimersByTimeAsync(30000));
  expect(screen.getByRole('button', { name: 'Finish instructions' })).toBeEnabled();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
});

it('429 with a long Retry-After cannot unlock early due to timer overflow', async () => {
  const { result, pending, fetcher } = await setupProvider();
  jest.useFakeTimers();
  await act(async () => {
    const work = result.current.submit(); pending.resolve(response(429, {}, { 'Retry-After': '3000000' })); await work;
  });
  await act(() => jest.advanceTimersByTimeAsync(1000));
  await act(() => result.current.submit());
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(result.current.submission.retryAt).toBeGreaterThan(Date.now());
});
