import type { PropsWithChildren } from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { rawStop, sova } from '../fixtures/stops';
import { createApiClient } from '@/features/route-builder/api/client';
import { StopsCatalogProvider } from '@/features/route-builder/api/catalog-provider';
import { RouteDraftProvider, useRouteDraft } from '@/features/route-builder/state/draft-provider';
import { StopsScreen } from '@/features/route-builder/stops/StopsScreen';
import { QuantityModal } from '@/features/route-builder/stops/QuantityModal';
import type { RouteDraft } from '@/features/route-builder/types';

const second = { ...rawStop, id: 'second', name: 'Tal Optic', packages_max: null };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
function DraftControls() {
  const { draft, dispatch } = useRouteDraft();
  return <><Text testID="draft">{JSON.stringify(draft)}</Text><Pressable accessibilityRole="button" onPress={() => dispatch({ type: 'setInstructions', stopId: sova.id, text: 'Ring bell' })}><Text>Write instructions</Text></Pressable></>;
}
function Providers({ children }: PropsWithChildren) {
  return <SafeAreaProvider initialMetrics={metrics}><RouteDraftProvider client={createApiClient('http://test')}>{children}</RouteDraftProvider></SafeAreaProvider>;
}
function draft(): RouteDraft { return JSON.parse(screen.getByTestId('draft').props.children); }
async function setup() {
  const fetcher = jest.fn(async () => new Response(JSON.stringify({ items: [rawStop, second] })));
  const client = createApiClient('http://test', fetcher);
  await render(<StopsCatalogProvider client={client}><StopsScreen /><DraftControls /></StopsCatalogProvider>, { wrapper: Providers });
  await screen.findByRole('checkbox', { name: /Sova Studio Gallery/ });
  return fetcher;
}
const row = (name = sova.name) => screen.getByRole('checkbox', { name: new RegExp(name) });
const quantity = (name = sova.name) => screen.getByRole('button', { name: `Edit packages for ${name}` });

it('selected stops can continue; chips remove selections and update totals', async () => {
  const fetcher = await setup();
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
  await fireEvent.press(row());
  await fireEvent.press(row(second.name));
  expect(screen.getByRole('button', { name: 'Continue (2 stops)' })).toBeEnabled();
  const chips = within(screen.getByLabelText('Selected stops'));
  expect(chips.getByText(sova.name)).toBeTruthy();
  expect(chips.getByText(second.name)).toBeTruthy();
  expect(screen.getByText('2 packages | 2 stops')).toBeTruthy();
  await fireEvent.press(chips.getByRole('button', { name: `Remove ${sova.name} from route` }));
  expect(row()).not.toBeChecked();
  expect(chips.queryByText(sova.name)).toBeNull();
  expect(screen.getByText('1 package | 1 stop')).toBeTruthy();
  await fireEvent.press(row(second.name));
  expect(screen.getByRole('button', { name: 'Continue (0 stops)' })).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('quantity opens without toggling selection and Save applies only the staged value', async () => {
  await setup();
  expect(screen.queryByRole('button', { name: `Edit packages for ${sova.name}` })).toBeNull();
  await fireEvent.press(row());
  await fireEvent.press(quantity());
  expect(draft().stops).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Decrease packages' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  expect(screen.getByLabelText('Package quantity: 2')).toHaveTextContent('2');
  expect(draft().stops[0].packages).toBe(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(draft().stops[0].packages).toBe(2);
  expect(row()).toBeChecked();
  expect(screen.getByText('2 packages | 1 stop')).toBeTruthy();
  expect(within(screen.getByLabelText('Selected stops')).getByText('2×')).toBeTruthy();
  expect(screen.queryByText('Number of packages')).toBeNull();
});

it('close and native dismissal discard staged changes, and reopening starts with saved quantity', async () => {
  await setup();
  await fireEvent.press(row());
  await fireEvent.press(quantity());
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Close quantity' }));
  expect(draft().stops[0].packages).toBe(1);
  await fireEvent.press(quantity());
  expect(screen.getByLabelText(/Package quantity:/)).toHaveTextContent('1');
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  await fireEvent(screen.getByTestId('quantity-modal'), 'requestClose');
  expect(draft().stops[0].packages).toBe(1);
  expect(screen.queryByText('Number of packages')).toBeNull();
});

it('limits quantity to packagesMax and permits decreasing again', async () => {
  await setup();
  await fireEvent.press(row());
  await fireEvent.press(quantity());
  for (let i = 1; i < sova.packagesMax!; i++) await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  expect(screen.getByRole('button', { name: 'Increase packages' })).toBeDisabled();
  expect(screen.getByLabelText(/Package quantity:/)).toHaveTextContent('6');
  await fireEvent.press(screen.getByRole('button', { name: 'Decrease packages' }));
  expect(screen.getByRole('button', { name: 'Increase packages' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(draft().stops[0].packages).toBe(5);
});

it('unknown maximum permits 12 packages', async () => {
  await setup();
  await fireEvent.press(row(second.name));
  await fireEvent.press(quantity(second.name));
  for (let i = 1; i < 12; i++) await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  expect(screen.getByRole('button', { name: 'Increase packages' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(draft().stops[0].packages).toBe(12);
});

it('unknown maximum still stops at JavaScript safe integers', async () => {
  await render(<QuantityModal stop={{ stop: { ...sova, packagesMax: null }, packages: Number.MAX_SAFE_INTEGER, instructions: '' }} onSave={jest.fn()} onClose={jest.fn()} />, { wrapper: Providers });
  expect(screen.getByRole('button', { name: 'Increase packages' })).toBeDisabled();
});

it('One stop cancellation keeps both edited stops; confirmation retains the first intact', async () => {
  await setup();
  await fireEvent.press(row());
  await fireEvent.press(screen.getByRole('button', { name: 'Write instructions' }));
  await fireEvent.press(quantity());
  await fireEvent.press(screen.getByRole('button', { name: 'Increase packages' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await fireEvent.press(row(second.name));
  const before = draft();
  expect(screen.getByRole('button', { name: 'Multi-stop route' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'One stop' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  expect(draft()).toEqual(before);
  await fireEvent.press(screen.getByRole('button', { name: 'One stop' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Keep first stop' }));
  expect(draft()).toEqual({ mode: 'single', stops: [before.stops[0]] });
  expect(row()).toBeChecked();
  expect(row(second.name)).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'One stop' })).toBeSelected();
});

it('replacing a single stop with instructions requires confirmation and Cancel preserves it', async () => {
  await setup();
  await fireEvent.press(row());
  await fireEvent.press(screen.getByRole('button', { name: 'Write instructions' }));
  await fireEvent.press(screen.getByRole('button', { name: 'One stop' }));
  const before = draft();
  await fireEvent.press(row(second.name));
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  expect(draft()).toEqual(before);
  await fireEvent.press(row(second.name));
  await fireEvent.press(screen.getByRole('button', { name: 'Replace stop' }));
  expect(draft()).toEqual({ mode: 'single', stops: [{ stop: { ...sova, id: second.id, name: second.name, packagesMax: null }, packages: 1, instructions: '' }] });
  await fireEvent.press(screen.getByRole('button', { name: 'Multi-stop route' }));
  await fireEvent.press(row());
  expect(draft().stops.map(entry => entry.stop.id)).toEqual([second.id, sova.id]);
});

it('replaces a single stop without instructions immediately', async () => {
  await setup();
  await fireEvent.press(screen.getByRole('button', { name: 'One stop' }));
  await fireEvent.press(row());
  await fireEvent.press(row(second.name));
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(draft().stops.map(entry => entry.stop.id)).toEqual([second.id]);
});
