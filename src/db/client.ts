/**
 * Database client. One SQLite database, opened once, used through expo-sqlite's
 * ASYNC API on every platform.
 *
 * Why async (and not Drizzle's Expo driver): Drizzle's expo-sqlite driver uses
 * the synchronous SQLite API. On web that sync path serializes results through a
 * worker channel that truncates on multi-byte UTF-8 (e.g. emoji category icons),
 * producing "Unexpected end of JSON input". The async API has no such problem and
 * works identically on iOS, Android and web — so we use it directly and keep our
 * own thin typed repository layer on top (see src/data/*).
 *
 * Web uses the wa-sqlite WASM build, persisted to OPFS — see metro.config.js for
 * the headers that enables.
 */
import * as Crypto from 'expo-crypto';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_CATEGORIES, MIGRATIONS, SCHEMA_SQL } from './migrations';

const DATABASE_NAME = 'budget.db';

let dbInstance: SQLiteDatabase | null = null;
let initPromise: Promise<SQLiteDatabase> | null = null;

/** Generate a new device-side UUID (used for every primary key). */
export function newId(): string {
  return Crypto.randomUUID();
}

/** Initialize the database exactly once. Safe to call repeatedly. */
export function initDb(): Promise<SQLiteDatabase> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const db = await openDatabaseAsync(DATABASE_NAME);
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync(SCHEMA_SQL);
    await runMigrations(db);
    await seed(db);
    dbInstance = db;
    return db;
  })();
  return initPromise;
}

/** Get the initialized database handle. Throws if `initDb()` hasn't resolved. */
export function getDb(): SQLiteDatabase {
  if (!dbInstance) {
    throw new Error('Database not initialized — call initDb() first.');
  }
  return dbInstance;
}

/** Apply versioned migrations once each, tracked via PRAGMA user_version. */
async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  for (let i = version; i < MIGRATIONS.length; i++) {
    await db.execAsync(MIGRATIONS[i]);
    version = i + 1;
  }
  // PRAGMA can't be parameterized; version is a controlled integer.
  await db.execAsync(`PRAGMA user_version = ${version}`);
}

/** Seed the settings singleton and default categories on a fresh install. */
async function seed(db: SQLiteDatabase): Promise<void> {
  const now = Date.now();

  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM settings LIMIT 1',
  );
  if (!existing) {
    await db.runAsync(
      `INSERT INTO settings
        (id, budget_mode, suggestion_tightness, budget_period, currency, onboarded_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      // Start new users in Help Me Budget — zero setup, tracks from day one.
      ['singleton', 'help_me_budget', 'balanced', 'monthly', 'USD', now, now, now],
    );
  }

  const countRow = await db.getFirstAsync<{ count: number }>(
    'SELECT count(*) AS count FROM categories',
  );
  if (Number(countRow?.count ?? 0) === 0) {
    for (let i = 0; i < DEFAULT_CATEGORIES.length; i++) {
      const c = DEFAULT_CATEGORIES[i];
      await db.runAsync(
        `INSERT INTO categories
          (id, name, icon, color, sort_order, is_default, is_archived, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?, NULL)`,
        [newId(), c.name, c.icon, c.color, i, now, now],
      );
    }
  }
}
