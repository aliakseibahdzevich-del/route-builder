import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { FlatList, Keyboard, TextInput } from 'react-native';
import { renderRouter } from 'expo-router/testing-library';

import RootLayout from '@/app/_layout';
import Instructions from '@/app/instructions';
import Stops from '@/app/index';
import { rawStop } from '../fixtures/stops';

const otherStop = { ...rawStop, id: 'other', name: 'Tal Optic', address: '189 High St, Northbridge' };
const error = 'Add instructions for this stop before finishing';
const previousFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = previousFetch;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function start(items = [rawStop], initialUrl = '/') {
  const fetcher = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>()
    .mockImplementation(async () => new Response(JSON.stringify({ items }), { status: 200 }));
  globalThis.fetch = fetcher;
  const view = await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions }, { initialUrl });
  if (initialUrl === '/') {
    for (const item of items) {
      await fireEvent.press(await screen.findByRole('checkbox', { name: new RegExp(item.name) }));
    }
    await fireEvent.press(screen.getByRole('button', { name: `Continue (${items.length} ${items.length === 1 ? 'stop' : 'stops'})` }));
    await waitFor(() => expect(view.getPathname()).toBe('/instructions'));
  }
  return { view, fetcher };
}

it('blank instruction blocks finishing', async () => {
  const { fetcher } = await start();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getByText(error)).toBeVisible();
  expect(within(screen.getByTestId(`instruction-card-${rawStop.id}`)).getByText('!')).toBeVisible();
  expect(screen.getByLabelText('Instructions for Sova Studio Gallery')).toHaveStyle({ borderColor: '#B6772B' });
  expect(screen.queryByText('Instructions ready')).toBeNull();
  expect(fetcher.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true);
});

it('dismisses a focused invalid editor on a background tap without reviving it on layout', async () => {
  await start();
  jest.useFakeTimers();
  const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
  const scrollIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex');
  const input = screen.getByLabelText('Instructions for Sova Studio Gallery');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(screen.getByText(error)).toBeVisible();

  scrollIndex.mockClear();
  const blur = jest.fn();
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({ blur } as never);
  const list = screen.getByLabelText('Stop instructions');
  await fireEvent(list, 'responderRelease', { nativeEvent: { touches: [] } });
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(blur).toHaveBeenCalledTimes(1);
  await fireEvent(input, 'blur');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 500 } } });
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(scrollIndex).not.toHaveBeenCalled();
  expect(screen.getByText(error)).toBeVisible();
  expect(input).toHaveStyle({ borderColor: '#B6772B' });

  await fireEvent.changeText(input, 'Ring twice');
  expect(screen.queryByText(error)).toBeNull();
});

it('clears only its visible validation error on Clear all until the next Finish', async () => {
  await start([rawStop, otherStop]);
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getAllByText(error)).toHaveLength(2);
  await fireEvent.press(within(screen.getByTestId(`instruction-card-${rawStop.id}`)).getByRole('button', { name: /Clear all/ }));
  expect(within(screen.getByTestId(`instruction-card-${rawStop.id}`)).queryByText(error)).toBeNull();
  expect(within(screen.getByTestId('instruction-card-other')).getByText(error)).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getAllByText(error)).toHaveLength(2);
});

it('whitespace is invalid while a valid neighboring card is not marked', async () => {
  await start([rawStop, otherStop]);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), ' \n  ');
  await fireEvent.changeText(screen.getByLabelText('Instructions for Tal Optic'), 'Ring twice');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(within(screen.getByTestId(`instruction-card-${rawStop.id}`)).getByText(error)).toBeVisible();
  expect(within(screen.getByTestId('instruction-card-other')).queryByText(error)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Use the side door');
  expect(screen.queryByText(error)).toBeNull();
});

it('updates the counter and limits a 201-character paste to 200', async () => {
  await start();
  const input = screen.getByLabelText('Instructions for Sova Studio Gallery');
  await fireEvent.changeText(input, 'Ring twice');
  expect(screen.getByText('10/200')).toBeVisible();
  await fireEvent.changeText(input, 'x'.repeat(201));
  expect(screen.getByDisplayValue('x'.repeat(200))).toBeVisible();
  expect(screen.getByText('200/200')).toBeVisible();
});

it('Clear all clears only its own text and preserves both stops', async () => {
  await start([rawStop, otherStop]);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Side door');
  await fireEvent.changeText(screen.getByLabelText('Instructions for Tal Optic'), 'Ring twice');
  await fireEvent.press(within(screen.getByTestId(`instruction-card-${rawStop.id}`)).getByRole('button', { name: /Clear all/ }));
  expect(screen.getByLabelText('Instructions for Sova Studio Gallery')).toHaveDisplayValue('');
  expect(screen.getByLabelText('Instructions for Tal Optic')).toHaveDisplayValue('Ring twice');
  expect(screen.getByText('2 packages | 2 stops')).toBeVisible();
});

it('removes a card without changing its neighbor, and removing the last returns to Stops', async () => {
  const { view } = await start([rawStop, otherStop]);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Tal Optic'), 'Ring twice');
  await fireEvent.press(screen.getByRole('button', { name: 'Remove Sova Studio Gallery from route' }));
  expect(screen.queryByLabelText('Instructions for Sova Studio Gallery')).toBeNull();
  expect(screen.getByLabelText('Instructions for Tal Optic')).toHaveDisplayValue('Ring twice');
  await fireEvent.press(screen.getByRole('button', { name: 'Remove Tal Optic from route' }));
  await waitFor(() => expect(view.getPathname()).toBe('/'));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
});

it('keeps instructions and quantity when returning to Stops and reopening Instructions', async () => {
  const { view, fetcher } = await start();
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Side door');
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Stops' }));
  await waitFor(() => expect(view.getPathname()).toBe('/'));
  expect(screen.getByRole('checkbox', { name: /Sova Studio Gallery/ })).toBeChecked();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue (1 stop)' }));
  expect(await screen.findByLabelText('Instructions for Sova Studio Gallery')).toHaveDisplayValue('Side door');
  expect(screen.getByText('1×')).toBeVisible();
  expect(screen.getByText('42 King St, Northbridge')).toBeVisible();
  expect(screen.getByText('Saved for this session')).toBeVisible();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('confirmed failure preserves editable instructions, and clearing them restores local validation', async () => {
  const { fetcher } = await start();
  fetcher.mockImplementation(async () => new Response(JSON.stringify({ fields: { stops: 'Stop unavailable' } }), { status: 422 }));
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Ring twice');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(await screen.findByText('Stop unavailable')).toBeVisible();
  expect(screen.getByDisplayValue('Ring twice')).toBeVisible();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: /Clear all/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getByText(error)).toBeVisible();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
});

it('redirects an empty Instructions deep link to Stops', async () => {
  const { view } = await start([], '/instructions');
  await waitFor(() => expect(view.getPathname()).toBe('/'));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
});

it('validates and edits stops with object-prototype names as IDs safely', async () => {
  const { fetcher } = await start([{ ...rawStop, id: '__proto__' }, { ...otherStop, id: 'constructor' }]);
  expect(screen.queryByText(error)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(screen.getAllByText(error)).toHaveLength(2);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Side door');
  expect(screen.getAllByText(error)).toHaveLength(1);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Tal Optic'), 'Ring twice');
  expect(screen.queryByText(error)).toBeNull();
  fetcher.mockImplementation(async () => new Response(JSON.stringify({ id: 'route-prototype', status: 'draft', stops: [
    { stop_id: '__proto__', packages: 1, instructions: 'Side door' },
    { stop_id: 'constructor', packages: 1, instructions: 'Ring twice' },
  ] }), { status: 201 }));
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(await screen.findByText('Route created')).toBeVisible();
  expect(screen.getByText('route-prototype')).toBeVisible();
});

it('retries an unmeasured first invalid card and cancels recovery when leaving', async () => {
  const { view } = await start([rawStop, otherStop]);
  await fireEvent.changeText(screen.getByLabelText('Instructions for Sova Studio Gallery'), 'Side door');
  jest.useFakeTimers();
  // Keep the actual FlatList: its missing native measurements take the real
  // onScrollToIndexFailed path. Only the final native scrolling boundary is observed.
  const scrollIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex');
  const scrollOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenLastCalledWith({ index: 1, animated: false, viewPosition: 0, viewOffset: 0 });
  expect(scrollOffset).toHaveBeenCalled();
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Stops' }));
  expect(view.getPathname()).toBe('/');
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(scrollIndex).toHaveBeenCalledTimes(2);
});

it('reveals the input below a long heading and realigns it when the keyboard shrinks the viewport', async () => {
  await start();
  const input = screen.getByLabelText('Instructions for Sova Studio Gallery');
  // Native layout is the boundary: a wrapped heading puts the input 140pt
  // below the card top, and the keyboard leaves a 230pt list viewport.
  await fireEvent(input, 'layout', { nativeEvent: { layout: { x: 0, y: 140, width: 320, height: 112 } } });
  jest.useFakeTimers();
  const scrollIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenLastCalledWith({ index: 0, animated: false, viewPosition: 0, viewOffset: -140 });
  scrollIndex.mockClear();
  await fireEvent(screen.getByLabelText('Stop instructions'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 230 } } });
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenLastCalledWith({ index: 0, animated: false, viewPosition: 0, viewOffset: -140 });
  await fireEvent.changeText(input, 'Ring twice');
  scrollIndex.mockClear();
  await fireEvent(screen.getByLabelText('Stop instructions'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 500 } } });
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).not.toHaveBeenCalled();
});

it.each([false, true])('lets a user dismiss the keyboard before editing (queued realignment: %s)', async queued => {
  await start();
  jest.useFakeTimers();
  const scrollIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex');
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenCalledTimes(1);
  const list = screen.getByLabelText('Stop instructions');
  if (queued) {
    await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 230 } } });
  }
  scrollIndex.mockClear();
  await fireEvent(list, 'scrollBeginDrag', { nativeEvent: { contentOffset: { x: 0, y: 140 } } });
  // on-drag keyboard dismissal expands the viewport without a text edit.
  await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 500 } } });
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(scrollIndex).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Instructions for Sova Studio Gallery')).toHaveDisplayValue('');
  // Validation is still available when explicitly requested again.
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  await act(() => jest.advanceTimersByTimeAsync(100));
  expect(scrollIndex).toHaveBeenCalledTimes(1);
});
