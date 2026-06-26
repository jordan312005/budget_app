/**
 * Sync engine. Local SQLite stays the source of truth; this pushes locally
 * changed rows up and pulls remote changes down, with last-write-wins by
 * `updated_at`. Each synced table carries a `dirty` flag (set on local writes,
 * cleared after a successful push) so we never re-push rows we just pulled.
 *
 * Conflict handling:
 *   - Push: upsert dirty rows; a Postgres trigger keeps the newer `updated_at`.
 *   - Pull: rows with `updated_at` newer than our watermark are merged into
 *     SQLite only if they're newer than the local copy.
 *   - Deletes propagate as tombstones (`deleted_at`); queries already skip them.
 *
 * Settings are special — one row per user, keyed by `user_id` on the server but
 * `id = 'singleton'` locally — so they're handled separately from the generic
 * id-keyed tables.
 */
import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { invalidateData } from '@/data/reactive';
import { getDb } from '@/db/client';
import { supabase } from './supabase';
import { getSyncValue, setSyncValue } from './syncState';

interface SyncTable {
  name: string;
  columns: string[];
}

// Generic id-keyed tables. `dirty` is local-only and never sent to the server.
const TABLES: SyncTable[] = [
  {
    name: 'categories',
    columns: ['id', 'name', 'icon', 'color', 'sort_order', 'is_default', 'is_archived', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'transactions',
    columns: ['id', 'amount', 'type', 'category_id', 'date', 'note', 'source', 'recurring_rule_id', 'created_at', 'updated_at', 'deleted_at'],
  },
  {
    name: 'category_budgets',
    columns: ['id', 'category_id', 'self_set_amount', 'override_amount', 'created_at', 'updated_at'],
  },
  {
    name: 'recurring_rules',
    columns: ['id', 'label', 'category_id', 'expected_amount', 'cadence', 'next_expected_date', 'status', 'confidence', 'created_at', 'updated_at', 'deleted_at'],
  },
];

const SETTINGS_COLUMNS = [
  'budget_mode',
  'suggestion_tightness',
  'budget_period',
  'currency',
  'onboarded_at',
  'created_at',
  'updated_at',
];

// Serialize syncs so two triggers can't interleave.
let running: Promise<void> | null = null;

/** Push dirty rows + pull remote changes. No-op when not configured/signed in. */
export function syncNow(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (running) return running;
  running = doSync().finally(() => {
    running = null;
  });
  return running;
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function doSync(): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const db = getDb();
  const since = Number((await getSyncValue('last_pulled_at')) ?? 0);

  // `changed` tracks whether anything actually moved, so a settled sync doesn't
  // call invalidateData() and trigger an endless change→sync→change loop.
  let changed = false;

  // Push first so our local edits win ties we just made.
  for (const t of TABLES) changed = (await pushTable(db, t, userId)) > 0 || changed;
  changed = (await pushSettings(db, userId)) || changed;

  // Then pull everything newer than the watermark.
  let max = since;
  for (const t of TABLES) {
    const res = await pullTable(db, t, since);
    max = Math.max(max, res.max);
    changed = res.applied > 0 || changed;
  }
  const sres = await pullSettings(db, userId);
  max = Math.max(max, sres.max);
  changed = sres.applied || changed;

  await setSyncValue('last_pulled_at', String(max));
  if (changed) invalidateData();
}

async function pushTable(db: SQLiteDatabase, t: SyncTable, userId: string): Promise<number> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT ${t.columns.join(', ')} FROM ${t.name} WHERE dirty = 1`,
  );
  if (rows.length === 0) return 0;

  const payload = rows.map((r) => ({ ...r, user_id: userId }));
  const { error } = await supabase!.from(t.name).upsert(payload, { onConflict: 'id' });
  if (error) throw error;

  const ids = rows.map((r) => r.id as string);
  const placeholders = ids.map(() => '?').join(', ');
  await db.runAsync(`UPDATE ${t.name} SET dirty = 0 WHERE id IN (${placeholders})`, ids);
  return rows.length;
}

async function pullTable(
  db: SQLiteDatabase,
  t: SyncTable,
  since: number,
): Promise<{ max: number; applied: number }> {
  const { data, error } = await supabase!
    .from(t.name)
    .select('*')
    .gt('updated_at', since)
    .order('updated_at', { ascending: true });
  if (error) throw error;

  // Upsert, but only overwrite when the incoming row is strictly newer.
  const insertCols = [...t.columns, 'dirty'];
  const valuePlaceholders = insertCols.map(() => '?').join(', ');
  const updates = t.columns
    .filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  const sql = `INSERT INTO ${t.name} (${insertCols.join(', ')}) VALUES (${valuePlaceholders})
     ON CONFLICT(id) DO UPDATE SET ${updates}, dirty = 0
     WHERE excluded.updated_at > ${t.name}.updated_at`;

  let max = since;
  let applied = 0;
  for (const row of data ?? []) {
    const values: SQLiteBindValue[] = t.columns.map(
      (c) => ((row as Record<string, unknown>)[c] ?? null) as SQLiteBindValue,
    );
    values.push(0); // dirty = 0 for pulled rows
    const res = await db.runAsync(sql, values);
    applied += res.changes;
    const u = Number((row as Record<string, unknown>).updated_at);
    if (Number.isFinite(u) && u > max) max = u;
  }
  return { max, applied };
}

async function pushSettings(db: SQLiteDatabase, userId: string): Promise<boolean> {
  const row = await db.getFirstAsync<Record<string, unknown>>(
    "SELECT * FROM settings WHERE id = 'singleton'",
  );
  if (!row || row.dirty !== 1) return false;

  const payload: Record<string, unknown> = { user_id: userId };
  for (const c of SETTINGS_COLUMNS) payload[c] = row[c];
  const { error } = await supabase!.from('settings').upsert(payload, { onConflict: 'user_id' });
  if (error) throw error;

  await db.runAsync("UPDATE settings SET dirty = 0 WHERE id = 'singleton'");
  return true;
}

async function pullSettings(
  db: SQLiteDatabase,
  userId: string,
): Promise<{ max: number; applied: boolean }> {
  const { data, error } = await supabase!
    .from('settings')
    .select('*')
    .eq('user_id', userId)
    .limit(1);
  if (error) throw error;
  const s = data?.[0] as Record<string, unknown> | undefined;
  if (!s) return { max: 0, applied: false };

  // Apply only if the server row is newer than the local singleton.
  const sets = SETTINGS_COLUMNS.map((c) => `${c} = ?`).join(', ');
  const values: SQLiteBindValue[] = SETTINGS_COLUMNS.map((c) => (s[c] ?? null) as SQLiteBindValue);
  const res = await db.runAsync(
    `UPDATE settings SET ${sets}, dirty = 0 WHERE id = 'singleton' AND ? > updated_at`,
    [...values, Number(s.updated_at)],
  );
  return { max: Number(s.updated_at) || 0, applied: res.changes > 0 };
}

// --------------------------------------------------------------------------
// First-sync bootstrap (runs once right after sign-in)
// --------------------------------------------------------------------------

/**
 * Decide push-up vs pull-down on sign-in:
 *   - If the account already has data on the server (e.g. signing in on a second
 *     device), the server wins: local data is cleared and replaced by a pull.
 *   - If it's the account's first sign-in ever, local data is pushed up.
 * This matches the "one user per device" choice.
 */
export async function bootstrapForUser(userId: string): Promise<void> {
  if (!supabase) return;
  const db = getDb();

  const { data, error } = await supabase
    .from('settings')
    .select('user_id')
    .eq('user_id', userId)
    .limit(1);
  if (error) throw error;
  const serverHasData = Boolean(data && data.length > 0);

  if (serverHasData) {
    await clearLocalData(db);
  } else {
    await markAllDirty(db);
  }
  await setSyncValue('last_pulled_at', '0');
  await setSyncValue('user_id', userId);
  await syncNow();
}

async function markAllDirty(db: SQLiteDatabase): Promise<void> {
  for (const t of TABLES) await db.runAsync(`UPDATE ${t.name} SET dirty = 1`);
  await db.runAsync("UPDATE settings SET dirty = 1 WHERE id = 'singleton'");
}

async function clearLocalData(db: SQLiteDatabase): Promise<void> {
  for (const t of TABLES) await db.runAsync(`DELETE FROM ${t.name}`);
  // Keep the settings row but force the server copy to win on the next pull.
  await db.runAsync("UPDATE settings SET updated_at = 0, dirty = 0 WHERE id = 'singleton'");
}
