import { createContext, useContext, useMemo, useReducer, type Dispatch, type PropsWithChildren } from 'react';

import { createEmptyDraft, draftReducer, type DraftAction } from './draft';
import type { RouteDraft } from '../types';

interface RouteDraftContextValue {
  draft: RouteDraft;
  dispatch: Dispatch<DraftAction>;
}

const RouteDraftContext = createContext<RouteDraftContextValue | undefined>(undefined);

export function RouteDraftProvider({ children }: PropsWithChildren) {
  const [draft, dispatch] = useReducer(draftReducer, undefined, createEmptyDraft);
  const value = useMemo(() => ({ draft, dispatch }), [draft]);

  return <RouteDraftContext.Provider value={value}>{children}</RouteDraftContext.Provider>;
}

export function useRouteDraft(): RouteDraftContextValue {
  const context = useContext(RouteDraftContext);
  if (context === undefined) {
    throw new Error('useRouteDraft must be used within RouteDraftProvider');
  }
  return context;
}
