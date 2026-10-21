/// <reference types="expo-router/build/ts-declarations/expect" />

import { fireEvent, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import RootLayout from '@/app/_layout';
import Stops from '@/app/index';
import Instructions from '@/app/instructions';
import { rawStops24 } from '../fixtures/stops';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

function mockHttp() {
  const fetcher = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockImplementation((_url, init) => {
    if (init?.method === 'POST') {
      return Promise.resolve(new Response(JSON.stringify({
        id: 'route-flow-123', status: 'draft', ...JSON.parse(init.body as string),
      }), { status: 201 }));
    }
    return Promise.resolve(new Response(JSON.stringify({ items: rawStops24.slice(0, 3) }), { status: 200 }));
  });
  globalThis.fetch = fetcher;
  return fetcher;
}

it('preserves the draft through real routes, removes one stop, and submits the remaining two in order', async () => {
  const fetcher = mockHttp();
  await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions });
  for (const name of ['Sova Studio Gallery', 'Bluebell Event Hall', 'North Cafe']) {
    await fireEvent.press(await screen.findByRole('checkbox', { name: new RegExp(`^${name},`) }));
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Edit packages for Sova Studio Gallery' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue (3 stops)' }));
  await waitFor(() => expect(screen).toHavePathname('/instructions'));
  const texts = [
    ['Sova Studio Gallery', 'Ring twice'],
    ['Bluebell Event Hall', 'Use the side door'],
    ['North Cafe', 'Ask for Alex'],
  ];
  for (const [name, text] of texts) {
    await fireEvent.changeText(screen.getByLabelText(`Instructions for ${name}`), text);
  }

  await fireEvent.press(screen.getByRole('button', { name: 'Back to Stops' }));
  await waitFor(() => expect(screen).toHavePathname('/'));
  expect(screen.getByText('5 packages | 3 stops')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: /^Sova Studio Gallery,/ })).toBeChecked();
  await fireEvent.press(screen.getByRole('button', { name: 'Edit packages for Sova Studio Gallery' }));
  expect(screen.getByLabelText('Package quantity: 3')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Close quantity' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue (3 stops)' }));
  await waitFor(() => expect(screen).toHavePathname('/instructions'));
  for (const [name, text] of texts) {
    expect(screen.getByLabelText(`Instructions for ${name}`)).toHaveDisplayValue(text);
  }
  expect(within(screen.getByTestId('instruction-card-stp_1002')).getByLabelText('3 packages')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove North Cafe from route' }));
  expect(screen.queryByLabelText('Instructions for North Cafe')).toBeNull();
  expect(screen.getByText('4 packages | 2 stops')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish instructions' }));
  expect(await screen.findByText('Route created')).toBeVisible();
  expect(screen.getByText('route-flow-123')).toBeVisible();

  const postCalls = fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(postCalls).toHaveLength(1);
  expect(postCalls[0][0]).toMatch(/\/v1\/routes$/);
  expect(JSON.parse(postCalls[0][1]!.body as string)).toEqual({ stops: [
    { stop_id: 'stp_1002', packages: 3, instructions: 'Ring twice' },
    { stop_id: 'stp_1000', packages: 1, instructions: 'Use the side door' },
  ] });
  const getCalls = fetcher.mock.calls.filter(([, init]) => init?.method !== 'POST');
  expect(getCalls).toHaveLength(1);
  expect(getCalls[0][0]).toMatch(/\/v1\/stops\?page=1&page_size=50$/);
});

it('empty instructions deep link returns to stops', async () => {
  const fetcher = mockHttp();
  await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions }, { initialUrl: '/instructions' });
  await waitFor(() => expect(screen).toHavePathname('/'));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
});

it('switches header tabs without stacking routes while Continue opens Instructions', async () => {
  mockHttp();
  await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions });
  await fireEvent.press(await screen.findByRole('checkbox', { name: /^Sova Studio Gallery,/ }));

  await fireEvent.press(screen.getByRole('button', { name: 'Instructions' }));
  await waitFor(() => expect(screen).toHavePathname('/instructions'));
  expect(router.canGoBack()).toBe(false);

  await fireEvent.press(screen.getByRole('button', { name: 'Stops' }));
  await waitFor(() => expect(screen).toHavePathname('/'));
  expect(router.canGoBack()).toBe(false);

  await fireEvent.press(screen.getByRole('button', { name: 'Continue (1 stop)' }));
  await waitFor(() => expect(screen).toHavePathname('/instructions'));
  expect(router.canGoBack()).toBe(true);
});

it('removing the final instruction card returns to stops without submitting', async () => {
  const fetcher = mockHttp();
  await renderRouter({ _layout: RootLayout, index: Stops, instructions: Instructions });
  await fireEvent.press(await screen.findByRole('checkbox', { name: /^Sova Studio Gallery,/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue (1 stop)' }));
  await waitFor(() => expect(screen).toHavePathname('/instructions'));
  await fireEvent.press(screen.getByRole('button', { name: 'Remove Sova Studio Gallery from route' }));
  await waitFor(() => expect(screen).toHavePathname('/'));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
});
