import { createElement, type PropsWithChildren } from 'react';
import { createApiClient } from '@/features/route-builder/api/client';
import { act, renderHook } from '@testing-library/react-native';

import { stop } from '../fixtures/stops';
import { createEmptyDraft, draftReducer, limitInstructions, validateDraft } from '@/features/route-builder/state/draft';
import { RouteDraftProvider, useRouteDraft } from '@/features/route-builder/state/draft-provider';
import type { RouteDraft, Stop } from '@/features/route-builder/types';

const otherStop: Stop = { ...stop, id: 'stp_other', name: 'North Cafe', packagesMax: null };

function selectedDraft(): RouteDraft {
  return draftReducer(createEmptyDraft(), { type: 'selectStop', stop });
}

describe('route draft selection', () => {
  it('starts each session with an independent empty multi-stop draft', () => {
    const first = createEmptyDraft();
    expect(first).toEqual({ mode: 'multi', stops: [] });
    expect(first.stops).not.toBe(createEmptyDraft().stops);
  });

  it('adds stops in selection order with one package and blank instructions', () => {
    const draft = draftReducer(selectedDraft(), { type: 'selectStop', stop: otherStop });
    expect(draft.stops).toEqual([
      { stop, packages: 1, instructions: '' },
      { stop: otherStop, packages: 1, instructions: '' },
    ]);
  });

  it('toggles an existing id off even when its directory data changed', () => {
    const draft = draftReducer(selectedDraft(), { type: 'selectStop', stop: otherStop });
    expect(draftReducer(draft, { type: 'selectStop', stop: { ...stop, name: 'Reloaded' } }).stops)
      .toEqual([{ stop: otherStop, packages: 1, instructions: '' }]);
  });

  it('replaces the selected stop in single mode', () => {
    const draft = draftReducer(selectedDraft(), { type: 'setMode', mode: 'single' });
    expect(draftReducer(draft, { type: 'selectStop', stop: otherStop })).toEqual({
      mode: 'single', stops: [{ stop: otherStop, packages: 1, instructions: '' }],
    });
  });

  it('preserves the first stop and its edits when switching to single mode', () => {
    let draft = draftReducer(selectedDraft(), { type: 'setInstructions', stopId: stop.id, text: 'Use side door' });
    draft = draftReducer(draft, { type: 'setPackages', stopId: stop.id, packages: 3 });
    draft = draftReducer(draft, { type: 'selectStop', stop: otherStop });
    expect(draftReducer(draft, { type: 'setMode', mode: 'single' })).toEqual({
      mode: 'single', stops: [{ stop, packages: 3, instructions: 'Use side door' }],
    });
  });

  it('allows adding stops again after switching back to multi mode', () => {
    let draft = draftReducer(selectedDraft(), { type: 'setMode', mode: 'single' });
    draft = draftReducer(draft, { type: 'setMode', mode: 'multi' });
    expect(draftReducer(draft, { type: 'selectStop', stop: otherStop }).stops.map(({ stop }) => stop.id))
      .toEqual([stop.id, otherStop.id]);
  });

  it('removes only the requested stop', () => {
    const draft = draftReducer(selectedDraft(), { type: 'selectStop', stop: otherStop });
    expect(draftReducer(draft, { type: 'removeStop', stopId: otherStop.id }).stops)
      .toEqual([{ stop, packages: 1, instructions: '' }]);
  });

  it('resets mode and edits for a new route without changing the old draft', () => {
    const draft = draftReducer(selectedDraft(), { type: 'setMode', mode: 'single' });
    expect(draftReducer(draft, { type: 'reset' })).toEqual({ mode: 'multi', stops: [] });
    expect(draft.stops).toHaveLength(1);
    expect(draft.mode).toBe('single');
  });

  it('keeps a stop snapshot independent of caller mutation and directory reloads', () => {
    const directoryStop = { ...stop };
    const draft = draftReducer(createEmptyDraft(), { type: 'selectStop', stop: directoryStop });
    directoryStop.name = 'Reloaded name';
    directoryStop.packagesMax = 1;
    expect(draft.stops[0].stop).toEqual(stop);
    expect(draftReducer(draft, { type: 'setPackages', stopId: stop.id, packages: 6 }).stops[0].packages).toBe(6);
  });
});

describe('route draft editing', () => {
  it.each([0, -1, NaN, 1.5, 7, Infinity, Number.MAX_SAFE_INTEGER + 1])('ignores invalid package quantity %p', (packages) => {
    const draft = selectedDraft();
    expect(draftReducer(draft, { type: 'setPackages', stopId: stop.id, packages })).toBe(draft);
  });

  it('allows the known package maximum without mutating previous state', () => {
    const draft = selectedDraft();
    expect(draftReducer(draft, { type: 'setPackages', stopId: stop.id, packages: 6 }).stops[0].packages).toBe(6);
    expect(draft.stops[0].packages).toBe(1);
  });

  it('allows any positive safe integer for an unknown maximum', () => {
    const draft = draftReducer(createEmptyDraft(), { type: 'selectStop', stop: otherStop });
    expect(draftReducer(draft, { type: 'setPackages', stopId: otherStop.id, packages: 12 }).stops[0].packages).toBe(12);
    expect(draftReducer(draft, { type: 'setPackages', stopId: otherStop.id, packages: Number.MAX_SAFE_INTEGER }).stops[0].packages).toBe(Number.MAX_SAFE_INTEGER);
    expect(draftReducer(draft, { type: 'setPackages', stopId: otherStop.id, packages: Number.MAX_SAFE_INTEGER + 1 })).toBe(draft);
  });

  it('limits stored instructions and clears only the requested card', () => {
    let draft = draftReducer(selectedDraft(), { type: 'setInstructions', stopId: stop.id, text: 'First entrance' });
    draft = draftReducer(draft, { type: 'selectStop', stop: otherStop });
    draft = draftReducer(draft, { type: 'setInstructions', stopId: otherStop.id, text: 'a'.repeat(201) });
    expect(draft.stops[1].instructions).toHaveLength(200);
    const cleared = draftReducer(draft, { type: 'clearInstructions', stopId: otherStop.id });
    expect(cleared.stops.map(({ instructions }) => instructions)).toEqual(['First entrance', '']);
    expect(draft.stops[1].instructions).toHaveLength(200);
  });

  it('ignores edits and removals for an unselected id', () => {
    const draft = selectedDraft();
    expect(draftReducer(draft, { type: 'removeStop', stopId: 'missing' })).toBe(draft);
    expect(draftReducer(draft, { type: 'setPackages', stopId: 'missing', packages: 2 })).toBe(draft);
    expect(draftReducer(draft, { type: 'setInstructions', stopId: 'missing', text: 'Delivery' })).toBe(draft);
    expect(draftReducer(draft, { type: 'clearInstructions', stopId: 'missing' })).toBe(draft);
  });
});

describe('instruction boundaries', () => {
  it('limits plain text to 200 UTF-16 units', () => {
    expect(limitInstructions('a'.repeat(201))).toHaveLength(200);
  });

  it('does not split a code point crossing the limit', () => {
    expect(limitInstructions('a'.repeat(199) + '🚚')).toBe('a'.repeat(199));
  });

  it('preserves a code point fitting exactly at the limit', () => {
    expect(limitInstructions('a'.repeat(198) + '🚚tail')).toBe('a'.repeat(198) + '🚚');
    expect(limitInstructions('  Leave 🚚 here  ')).toBe('  Leave 🚚 here  ');
  });
});

describe('route draft validation', () => {
  it('rejects an empty route', () => {
    expect(validateDraft(createEmptyDraft())).toEqual({ canSubmit: false, errorsByStopId: {} });
  });

  it('identifies all stops with missing instructions', () => {
    const draft: RouteDraft = { mode: 'multi', stops: [
      { stop, packages: 1, instructions: '  ' },
      { stop: otherStop, packages: 1, instructions: '\n\t' },
    ] };
    expect(validateDraft(draft)).toEqual({ canSubmit: false, errorsByStopId: {
      [stop.id]: 'Add instructions for this stop before finishing',
      [otherStop.id]: 'Add instructions for this stop before finishing',
    } });
  });

  it.each([0, -1, NaN, 1.5, 7, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects a draft containing invalid quantity %p', (packages) => {
    const validation = validateDraft({ mode: 'multi', stops: [{ stop, packages, instructions: 'Deliver here' }] });
    expect(validation.canSubmit).toBe(false);
    expect(validation.errorsByStopId[stop.id]).toEqual(expect.any(String));
  });

  it('accepts a complete draft with known and unknown package limits', () => {
    expect(validateDraft({ mode: 'multi', stops: [
      { stop, packages: 6, instructions: '  Reception  ' },
      { stop: otherStop, packages: 12, instructions: 'Side door' },
    ] })).toEqual({ canSubmit: true, errorsByStopId: {} });
  });

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    'stores missing-instruction errors for prototype-like stop id %s', (id) => {
      const validation = validateDraft({ mode: 'multi', stops: [
        { stop: { ...stop, id }, packages: 1, instructions: '  ' },
      ] });
      expect(validation.canSubmit).toBe(false);
      expect(validation.errorsByStopId[id]).toBe('Add instructions for this stop before finishing');
      expect(Object.keys(validation.errorsByStopId)).toEqual([id]);
    },
  );

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    'has no inherited error for valid stop id %s', (id) => {
      const validation = validateDraft({ mode: 'multi', stops: [
        { stop: { ...stop, id }, packages: 1, instructions: 'Reception' },
      ] });
      expect(validation.canSubmit).toBe(true);
      expect(validation.errorsByStopId[id]).toBeUndefined();
      expect(Object.keys(validation.errorsByStopId)).toEqual([]);
    },
  );
});

const client = createApiClient('http://test');
function DraftWrapper({ children }: PropsWithChildren) {
  return createElement(RouteDraftProvider, { client }, children);
}

describe('shared route draft provider', () => {
  it('shares edits between consumers and preserves them across rerenders', async () => {
    const { result, rerender } = await renderHook(() => ({ stopsScreen: useRouteDraft(), instructionsScreen: useRouteDraft() }), {
      wrapper: DraftWrapper,
    });
    await act(() => result.current.stopsScreen.dispatch({ type: 'selectStop', stop }));
    await act(() => result.current.instructionsScreen.dispatch({ type: 'setInstructions', stopId: stop.id, text: 'Reception' }));
    await rerender(undefined);
    expect(result.current.stopsScreen.draft.stops).toEqual([{ stop, packages: 1, instructions: 'Reception' }]);
    expect(result.current.instructionsScreen.draft).toBe(result.current.stopsScreen.draft);
    await act(() => result.current.instructionsScreen.dispatch({ type: 'reset' }));
    expect(result.current.stopsScreen.draft).toEqual({ mode: 'multi', stops: [] });
  });

  it('keeps independently mounted sessions isolated', async () => {
    const first = await renderHook(useRouteDraft, { wrapper: DraftWrapper });
    const second = await renderHook(useRouteDraft, { wrapper: DraftWrapper });
    await act(() => first.result.current.dispatch({ type: 'selectStop', stop }));
    expect(second.result.current.draft.stops).toEqual([]);
  });
});
