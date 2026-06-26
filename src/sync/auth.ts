/**
 * Auth helpers (email + password). Thin wrappers over Supabase Auth that return
 * a simple { error } shape so the UI doesn't depend on supabase-js types.
 */
import type { Session } from '@supabase/supabase-js';

import { supabase } from './supabase';

export interface AuthResult {
  error: string | null;
}

export async function signUp(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return { error: 'Sync is not configured.' };
  const { error } = await supabase.auth.signUp({ email, password });
  return { error: error?.message ?? null };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return { error: 'Sync is not configured.' };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error: error?.message ?? null };
}

export async function signOut(): Promise<void> {
  await supabase?.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}
