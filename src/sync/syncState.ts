/**
 * Tiny key/value store backed by the local `sync_state` table. Holds the pull
 * watermark and the currently signed-in user id.
 */
import { getDb } from '@/db/client';

export async function getSyncValue(key: string): Promise<string | null> {
  const row = await getDb().getFirstAsync<{ value: string | null }>(
    'SELECT value FROM sync_state WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setSyncValue(key: string, value: string): Promise<void> {
  await getDb().runAsync(
    `INSERT INTO sync_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}
