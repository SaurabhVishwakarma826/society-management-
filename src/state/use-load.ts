import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { type ApiError, toApiError } from '@/lib/api';

/** Loads when the screen comes into view and whenever `key` changes. Pass key=null to wait. */
export function useLoad<D>(key: string | null, fn: () => Promise<D>) {
  const [state, setState] = useState<{ key: string | null; data: D | null; error: ApiError | null }>({ key: null, data: null, error: null });
  const latest = useRef(0);
  const run = useCallback(async () => {
    if (key === null) return;
    const mine = ++latest.current;
    try {
      const data = await fn();
      if (mine === latest.current) setState({ key, data, error: null });
    } catch (e) {
      const error = toApiError(e);
      if (mine === latest.current) setState((s) => ({ key, data: s.key === key ? s.data : null, error }));
    }
    // fn is described by key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useFocusEffect(useCallback(() => { void run(); return () => { latest.current++; }; }, [run]));
  const current = state.key === key;
  return { data: current ? state.data : null, error: current ? state.error : null, reload: run };
}

/** For buttons: blocks a second tap, keeps the error to show. Resolves true when it worked. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const running = useRef(false);
  const run = useCallback(async (fn: () => Promise<unknown>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true; setBusy(true); setError(null);
    try { await fn(); return true; } catch (e) { setError(toApiError(e)); return false; } finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, error, run, clear: useCallback(() => setError(null), []) };
}
