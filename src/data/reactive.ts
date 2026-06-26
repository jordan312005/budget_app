/**
 * Tiny reactive query layer.
 *
 * SQLite is the source of truth, but React needs to re-render when data changes.
 * Rather than depend on native-only change listeners (which don't fire on web),
 * we use an explicit invalidation bus: every repository mutation calls
 * `invalidateData()`, and every `useReactiveQuery` re-runs. This is more than
 * fast enough for a single-user app and behaves identically on every platform.
 */
import { useEffect, useRef, useState } from 'react';

const listeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

/** Call after any write so subscribed queries re-fetch. */
export function invalidateData(): void {
  listeners.forEach((l) => l());
  changeListeners.forEach((l) => l());
}

/**
 * Subscribe to data changes for side-effects (e.g. scheduling a sync push),
 * separate from query re-runs. Returns an unsubscribe function.
 */
export function subscribeDataChange(cb: () => void): () => void {
  changeListeners.add(cb);
  return () => changeListeners.delete(cb);
}

export interface QueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: unknown;
}

/**
 * Run an async query, re-running whenever `deps` change or data is invalidated.
 * A request counter guards against out-of-order responses overwriting newer ones.
 */
export function useReactiveQuery<T>(
  queryFn: () => Promise<T>,
  deps: unknown[],
): QueryState<T> {
  const [state, setState] = useState<QueryState<T>>({
    data: undefined,
    loading: true,
    error: null,
  });

  const queryRef = useRef(queryFn);
  queryRef.current = queryFn;
  const reqId = useRef(0);

  useEffect(() => {
    let active = true;
    const run = () => {
      const id = ++reqId.current;
      setState((s) => ({ ...s, loading: true }));
      queryRef
        .current()
        .then((data) => {
          if (active && id === reqId.current) {
            setState({ data, loading: false, error: null });
          }
        })
        .catch((error) => {
          if (active && id === reqId.current) {
            setState((s) => ({ ...s, loading: false, error }));
          }
        });
    };
    run();
    listeners.add(run);
    return () => {
      active = false;
      listeners.delete(run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
