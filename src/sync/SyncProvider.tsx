/**
 * Owns auth state and drives background sync. Mounted once, inside the DB gate
 * (so the database is ready). When sync isn't configured it's an inert pass-through.
 *
 * Sync triggers: once on sign-in (bootstrap), debounced after local data changes,
 * and whenever the app returns to the foreground.
 */
import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { subscribeDataChange } from '@/data/reactive';
import { bootstrapForUser, syncNow } from './engine';
import { isSyncConfigured, supabase } from './supabase';

interface AuthContextValue {
  configured: boolean;
  /** True until the initial persisted-session check resolves (avoids auth flash). */
  initializing: boolean;
  session: Session | null;
  email: string | null;
  syncing: boolean;
  lastSyncedAt: number | null;
  syncNow: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  configured: false,
  initializing: true,
  session: null,
  email: null,
  syncing: false,
  lastSyncedAt: null,
  syncNow: () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  // Unconfigured = no auth backend, so there's nothing to wait for.
  const [initializing, setInitializing] = useState(isSyncConfigured);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const bootstrappedFor = useRef<string | null>(null);

  const runSync = useCallback(async () => {
    if (!isSyncConfigured) return;
    setSyncing(true);
    try {
      await syncNow();
      setLastSyncedAt(Date.now());
    } catch (e) {
      console.warn('Sync failed', e);
    } finally {
      setSyncing(false);
    }
  }, []);

  // Track the auth session.
  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setInitializing(false));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // On sign-in: bootstrap (push-up or pull-down) exactly once per user.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) {
      bootstrappedFor.current = null;
      return;
    }
    if (bootstrappedFor.current === userId) return;
    bootstrappedFor.current = userId;
    (async () => {
      setSyncing(true);
      try {
        await bootstrapForUser(userId);
        setLastSyncedAt(Date.now());
      } catch (e) {
        console.warn('Initial sync failed', e);
      } finally {
        setSyncing(false);
      }
    })();
  }, [userId]);

  // Debounced sync on local changes + sync on foreground.
  useEffect(() => {
    if (!isSyncConfigured || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void runSync(), 1500);
    };
    const unsub = subscribeDataChange(schedule);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void runSync();
    });
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
      appSub.remove();
    };
  }, [userId, runSync]);

  return (
    <AuthContext.Provider
      value={{
        configured: isSyncConfigured,
        initializing,
        session,
        email: session?.user.email ?? null,
        syncing,
        lastSyncedAt,
        syncNow: runSync,
      }}>
      {children}
    </AuthContext.Provider>
  );
}
