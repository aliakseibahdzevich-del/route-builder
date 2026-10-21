import { StrictMode, type PropsWithChildren } from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { rawStop, sova } from '../fixtures/stops';
import { createApiClient } from '@/features/route-builder/api/client';
import { StopsCatalogProvider, useStopsCatalog } from '@/features/route-builder/api/catalog-provider';
import { RouteDraftProvider, useRouteDraft } from '@/features/route-builder/state/draft-provider';
import { StopsScreen } from '@/features/route-builder/stops/StopsScreen';
import RootLayout from '@/app/_layout';
import Instructions from '@/app/instructions';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const response = (status = 200, items: unknown = [rawStop], headers = {}) => new Response(JSON.stringify({ items }), { status, headers });
const fetchMock = () => jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
function Controls() {
  const catalog = useStopsCatalog();
  const { draft } = useRouteDraft();
  return <><Pressable onPress={catalog.reload}><Text>Reload catalog</Text></Pressable><Text testID="draft">{JSON.stringify(draft)}</Text></>;
}
function wrapper(fetcher: ReturnType<typeof fetchMock>) {
  const client = createApiClient('http://test', fetcher);
  return function Providers({ children }: PropsWithChildren) {
    return <SafeAreaProvider initialMetrics={metrics}><RouteDraftProvider client={client}><StopsCatalogProvider client={client}>{children}</StopsCatalogProvider></RouteDraftProvider></SafeAreaProvider>;
  };
}

afterEach(() => { jest.useRealTimers(); });

it('shows loading then list, filters locally, and clears empty search', async () => {
  const pending = deferred<Response>();
  const fetcher = fetchMock().mockReturnValue(pending.promise);
  await render(<StopsScreen />, { wrapper: wrapper(fetcher) });
  expect(screen.getByText('Loading stops…')).toBeTruthy();
  await act(() => pending.resolve(response()));
  expect(await screen.findByText(sova.name)).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('Search by name, street, or phone'), 'nothing');
  expect(screen.getByText('No stop found')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByText(sova.name)).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('Search by name, street, or phone'), 'King');
  expect(screen.getByText(sova.name)).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('shows Retry after a failure and loads the directory on retry', async () => {
  const fetcher = fetchMock().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(response());
  await render(<StopsScreen />, { wrapper: wrapper(fetcher) });
  await fireEvent.press(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(sova.name)).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('shows a separate empty directory state', async () => {
  await render(<StopsScreen />, { wrapper: wrapper(fetchMock().mockResolvedValue(response(200, null))) });
  expect(await screen.findByText('No stops available')).toBeTruthy();
});

it('keeps old addresses and selected draft across refresh and errors, coalescing reloads', async () => {
  const pending = deferred<Response>();
  const fetcher = fetchMock().mockResolvedValueOnce(response()).mockReturnValue(pending.promise);
  await render(<><StopsScreen /><Controls /></>, { wrapper: wrapper(fetcher) });
  await fireEvent.press(await screen.findByRole('checkbox', { name: /Sova Studio Gallery/ }));
  await fireEvent.press(screen.getByText('Reload catalog'));
  await fireEvent.press(screen.getByText('Reload catalog'));
  expect(screen.getByRole('checkbox', { name: /Sova Studio Gallery/ })).toBeChecked();
  expect(fetcher).toHaveBeenCalledTimes(2);
  await act(() => pending.resolve(response(400)));
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
  expect(JSON.parse(screen.getByTestId('draft').props.children).stops).toEqual([{ stop: sova, packages: 1, instructions: '' }]);
  expect(screen.getByRole('checkbox', { name: /Sova Studio Gallery/ })).toBeChecked();
});

it('cancels on unmount and ignores late completion', async () => {
  const pending = deferred<Response>();
  const fetcher = fetchMock().mockReturnValue(pending.promise);
  const view = await renderHook(useStopsCatalog, { wrapper: wrapper(fetcher) });
  const signal = fetcher.mock.calls[0][1]?.signal;
  await view.unmount();
  expect(signal?.aborted).toBe(true);
  await act(() => pending.resolve(response()));
});

it('isolates cancelled Strict Mode requests from the live load', async () => {
  const old = deferred<Response>();
  const live = deferred<Response>();
  const fetcher = fetchMock().mockReturnValueOnce(old.promise).mockReturnValue(live.promise);
  const Providers = wrapper(fetcher);
  await render(<StrictMode><Providers><StopsScreen /></Providers></StrictMode>);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(() => live.resolve(response()));
  await act(() => old.resolve(response(400)));
  expect(screen.getByText(sova.name)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});

it('does not let reload bypass Retry-After after all automatic attempts', async () => {
  jest.useFakeTimers();
  const fetcher = fetchMock().mockImplementation(async () => response(429, [], { 'Retry-After': '2' }));
  const view = await renderHook(useStopsCatalog, { wrapper: wrapper(fetcher) });
  await act(async () => {});
  await act(() => jest.advanceTimersByTimeAsync(2000));
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(view.result.current.status).toBe('error');
  expect(view.result.current.retryAt).toBe(Date.now() + 2000);
  await act(() => { view.result.current.reload(); view.result.current.reload(); });
  expect(fetcher).toHaveBeenCalledTimes(3);
  await act(() => jest.advanceTimersByTimeAsync(2000));
  await act(() => view.result.current.reload());
  expect(fetcher).toHaveBeenCalledTimes(4);
  await view.unmount();
});

it('navigates Stops → Instructions → Stops with shared selection and one catalog load', async () => {
  const fetcher = fetchMock().mockResolvedValue(response());
  const previous = globalThis.fetch;
  globalThis.fetch = fetcher;
  try {
    const view = await renderRouter({ _layout: RootLayout, index: StopsScreen, instructions: Instructions });
    expect(screen.getByRole('button', { name: 'Instructions' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Sova Studio Gallery/ }));
    expect(screen.getByText('1 package | 1 stop')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue (1 stop)' }));
    await waitFor(() => expect(view.getPathname()).toBe('/instructions'));
    expect(screen.getByText('Sova Studio Gallery')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to Stops' }));
    await waitFor(() => expect(view.getPathname()).toBe('/'));
    expect(screen.getByRole('checkbox', { name: /Sova Studio Gallery/ })).toBeChecked();
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally { globalThis.fetch = previous; }
});
