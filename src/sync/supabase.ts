/**
 * Supabase client. Configured entirely from public env vars so the repo ships
 * without secrets — set these in a local `.env` (see .env.example):
 *
 *   EXPO_PUBLIC_SUPABASE_URL=...
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
 *
 * If they're absent the client is null and the whole app runs exactly as before,
 * fully local — sync is never a hard dependency.
 */
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** True when Supabase credentials are present and sync can run. */
export const isSyncConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSyncConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        // We use email/password, not magic links, so no URL session detection.
        detectSessionInUrl: false,
      },
    })
  : null;
