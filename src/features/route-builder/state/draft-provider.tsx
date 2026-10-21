import { createContext, useCallback, useContext, useMemo, useRef, useState, type Dispatch, type PropsWithChildren } from 'react';

import { createEmptyDraft, draftReducer, type DraftAction } from './draft';
import { useRouteSubmission, type SubmissionState } from './use-route-submission';
import type { ApiClient, RouteDraft } from '../types';

interface RouteDraftContextValue {
  draft: RouteDraft;
  dispatch: Dispatch<DraftAction>;
  submission: SubmissionState;
  submit: () => Promise<void>;
  startNewRoute: () => void;
  isLocked: () => boolean;
}

const RouteDraftContext = createContext<RouteDraftContextValue | undefined>(undefined);

export function RouteDraftProvider({ children, client }: PropsWithChildren<{ client: ApiClient }>) {
  const [draft, setDraft] = useState(createEmptyDraft);
  // Keep same-turn edits and resets visible to submission before React renders.
  const currentDraft = useRef(draft);
  const { submission, submit: submitDraft, resetSubmission, isLocked } = useRouteSubmission(draft, client);
  const dispatch = useCallback((action: DraftAction) => {
    if (isLocked()) return;
    currentDraft.current = draftReducer(currentDraft.current, action);
    setDraft(currentDraft.current);
  }, [isLocked]);
  const submit = useCallback(() => submitDraft(currentDraft.current), [submitDraft]);
  const startNewRoute = useCallback(() => {
    if (submission.status !== 'success' || !isLocked()) return;
    currentDraft.current = createEmptyDraft();
    resetSubmission();
    setDraft(currentDraft.current);
  }, [submission.status, isLocked, resetSubmission]);
  const value = useMemo(() => ({ draft, dispatch, submission, submit, startNewRoute, isLocked }), [draft, dispatch, submission, submit, startNewRoute, isLocked]);

  return <RouteDraftContext.Provider value={value}>{children}</RouteDraftContext.Provider>;
}

export function useRouteDraft(): RouteDraftContextValue {
  const context = useContext(RouteDraftContext);
  if (context === undefined) throw new Error('useRouteDraft must be used within RouteDraftProvider');
  return context;
}
