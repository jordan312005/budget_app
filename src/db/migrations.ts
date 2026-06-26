/**
 * Schema creation SQL, applied on every app start. Statements are idempotent
 * (`IF NOT EXISTS`) so running them repeatedly is safe — this is our lightweight
 * substitute for a full migration framework. When the schema changes in a
 * non-additive way later, we'll add explicit ALTER/migration steps here keyed by
 * a stored schema version.
 *
 * Keep this in sync with `schema.ts`.
 */

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY NOT NULL,
  budget_mode TEXT NOT NULL,
  suggestion_tightness TEXT NOT NULL,
  budget_period TEXT NOT NULL,
  currency TEXT NOT NULL,
  onboarded_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY NOT NULL,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL,
  category_id TEXT,
  date TEXT NOT NULL,
  note TEXT,
  source TEXT NOT NULL,
  recurring_rule_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (date);
CREATE INDEX IF NOT EXISTS idx_transactions_category_date ON transactions (category_id, date);
CREATE INDEX IF NOT EXISTS idx_transactions_deleted ON transactions (deleted_at);

CREATE TABLE IF NOT EXISTS category_budgets (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL UNIQUE,
  self_set_amount INTEGER,
  override_amount INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS recurring_rules (
  id TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL,
  category_id TEXT,
  expected_amount INTEGER NOT NULL,
  cadence TEXT NOT NULL,
  next_expected_date TEXT,
  status TEXT NOT NULL,
  confidence REAL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
`;

/**
 * Versioned migrations applied after the base schema, gated by PRAGMA
 * user_version so each runs exactly once (on fresh and existing installs alike).
 *
 * v1 adds the columns the sync engine needs:
 *   - `dirty` on every synced table — 1 when a row has local changes to push.
 *   - `sync_state` — small key/value store for the pull watermark and signed-in user.
 */
export const MIGRATIONS: string[] = [
  // v1
  `
  ALTER TABLE transactions ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE categories ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE category_budgets ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE recurring_rules ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE settings ADD COLUMN dirty INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );
  `,
];

/** Default categories seeded on first run. Colors are calm, muted tones. */
export const DEFAULT_CATEGORIES: {
  name: string;
  icon: string;
  color: string;
}[] = [
  { name: 'Food', icon: '🍔', color: '#E8A87C' },
  { name: 'Groceries', icon: '🛒', color: '#A0C4A0' },
  { name: 'Transport', icon: '🚗', color: '#84A9C0' },
  { name: 'Subscriptions', icon: '🔁', color: '#B5A8D1' },
  { name: 'Entertainment', icon: '🎬', color: '#E0A8B8' },
  { name: 'Shopping', icon: '🛍️', color: '#D4B483' },
  { name: 'Health', icon: '💊', color: '#8FB8AC' },
  { name: 'Bills', icon: '🧾', color: '#9AA0AC' },
  { name: 'Other', icon: '•', color: '#B0B4BA' },
];
