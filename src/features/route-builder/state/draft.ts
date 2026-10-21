import type { RouteDraft, RouteMode, RouteStop, Stop } from '../types';

export type DraftAction =
  | { type: 'selectStop'; stop: Stop }
  | { type: 'removeStop'; stopId: string }
  | { type: 'setMode'; mode: RouteMode }
  | { type: 'setPackages'; stopId: string; packages: number }
  | { type: 'setInstructions'; stopId: string; text: string }
  | { type: 'clearInstructions'; stopId: string }
  | { type: 'reset' };

export function createEmptyDraft(): RouteDraft {
  return { mode: 'multi', stops: [] };
}

export function limitInstructions(text: string): string {
  let limited = '';
  for (const character of text) {
    if (limited.length + character.length > 200) break;
    limited += character;
  }
  return limited;
}

function validPackages(stop: Stop, packages: number): boolean {
  return Number.isSafeInteger(packages) && packages >= 1 &&
    (stop.packagesMax === null || packages <= stop.packagesMax);
}

function updateStop(draft: RouteDraft, stopId: string, update: (entry: RouteStop) => RouteStop): RouteDraft {
  const index = draft.stops.findIndex(({ stop }) => stop.id === stopId);
  if (index === -1) return draft;
  const entry = draft.stops[index];
  const updated = update(entry);
  if (updated === entry) return draft;
  return { ...draft, stops: draft.stops.map((item, i) => i === index ? updated : item) };
}

export function draftReducer(draft: RouteDraft, action: DraftAction): RouteDraft {
  switch (action.type) {
    case 'selectStop': {
      if (draft.stops.some(({ stop }) => stop.id === action.stop.id)) {
        return { ...draft, stops: draft.stops.filter(({ stop }) => stop.id !== action.stop.id) };
      }
      const entry: RouteStop = { stop: { ...action.stop }, packages: 1, instructions: '' };
      return { ...draft, stops: draft.mode === 'single' ? [entry] : [...draft.stops, entry] };
    }
    case 'removeStop': {
      const stops = draft.stops.filter(({ stop }) => stop.id !== action.stopId);
      return stops.length === draft.stops.length ? draft : { ...draft, stops };
    }
    case 'setMode':
      return action.mode === draft.mode ? draft : {
        ...draft,
        mode: action.mode,
        stops: action.mode === 'single' ? draft.stops.slice(0, 1) : draft.stops,
      };
    case 'setPackages':
      return updateStop(draft, action.stopId, (entry) =>
        validPackages(entry.stop, action.packages) && entry.packages !== action.packages
          ? { ...entry, packages: action.packages } : entry);
    case 'setInstructions':
      return updateStop(draft, action.stopId, (entry) => {
        const instructions = limitInstructions(action.text);
        return entry.instructions === instructions ? entry : { ...entry, instructions };
      });
    case 'clearInstructions':
      return updateStop(draft, action.stopId, (entry) =>
        entry.instructions === '' ? entry : { ...entry, instructions: '' });
    case 'reset':
      return createEmptyDraft();
  }
}

export function validateDraft(draft: RouteDraft): { canSubmit: boolean; errorsByStopId: Record<string, string> } {
  const errorsByStopId: Record<string, string> = Object.create(null);
  for (const entry of draft.stops) {
    if (!validPackages(entry.stop, entry.packages)) {
      errorsByStopId[entry.stop.id] = 'Enter a valid package quantity for this stop';
    } else if (entry.instructions.trim().length === 0) {
      errorsByStopId[entry.stop.id] = 'Add instructions for this stop before finishing';
    }
  }
  return { canSubmit: draft.stops.length > 0 && Object.keys(errorsByStopId).length === 0, errorsByStopId };
}
