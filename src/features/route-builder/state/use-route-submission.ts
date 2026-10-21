import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, type ApiClient, type CreatedRoute, type RouteDraft } from '../types';
import { validateDraft } from './draft';

export interface SubmissionState {
  status: 'idle' | 'submitting' | 'success' | 'error';
  route: CreatedRoute | null;
  error: ApiError | null;
  outcomeUnknown: boolean;
  retryAt: number | null;
}

const emptySubmission = (): SubmissionState => ({ status: 'idle', route: null, error: null, outcomeUnknown: false, retryAt: null });

export function useRouteSubmission(draft: RouteDraft, client: ApiClient) {
  const [submission, setSubmission] = useState(emptySubmission);
  const busy = useRef(false);
  const completed = useRef(false);
  const retryAt = useRef<number | null>(null);
  const isLocked = useCallback(() => busy.current || completed.current, []);

  // Only refresh the manual retry affordance. A timer must never create a route.
  useEffect(() => {
    if (submission.retryAt === null) return;
    const deadline = submission.retryAt;
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      if (retryAt.current !== deadline) return;
      const remaining = deadline - Date.now();
      if (remaining > 0) {
        // Native timers use signed 32-bit delays; long server cooldowns must
        // remain locked rather than overflowing into an immediate callback.
        timer = setTimeout(refresh, Math.min(remaining, 2_147_483_647));
      } else {
        retryAt.current = null;
        setSubmission(current => ({ ...current, retryAt: null }));
      }
    }
    refresh();
    return () => clearTimeout(timer);
  }, [submission.retryAt]);

  const submit = useCallback(async (input: RouteDraft = draft): Promise<void> => {
    if (isLocked() || (retryAt.current !== null && Date.now() < retryAt.current) || !validateDraft(input).canSubmit) return;
    const stops = input.stops.map(entry => ({ ...entry, stop: { ...entry.stop } }));
    busy.current = true;
    setSubmission({ ...emptySubmission(), status: 'submitting' });
    try {
      const route = await client.createRoute(stops);
      completed.current = true;
      setSubmission({ ...emptySubmission(), status: 'success', route });
    } catch (cause) {
      const error = cause instanceof ApiError ? cause : new ApiError('network', 'Route creation failed');
      const outcomeUnknown = error.kind !== 'http' || (error.status ?? 0) >= 500;
      retryAt.current = error.status === 429 ? error.retryAt ?? null : null;
      setSubmission({ status: 'error', route: null, error, outcomeUnknown, retryAt: retryAt.current });
    } finally {
      busy.current = false;
    }
  }, [client, draft, isLocked]);

  const resetSubmission = useCallback(() => {
    if (busy.current) return;
    completed.current = false;
    retryAt.current = null;
    setSubmission(emptySubmission());
  }, []);

  return { submission, submit, resetSubmission, isLocked };
}
