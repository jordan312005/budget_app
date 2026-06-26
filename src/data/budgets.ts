/**
 * Category budgets repository — the per-category `self_set_amount` /
 * `override_amount` values. Both columns persist independently so switching
 * budget modes is never destructive (Phase 1 design).
 *
 * A row is created lazily the first time a category gets any budget value.
 */
import { getDb } from '@/db/client';
import type { CategoryBudget } from '@/types';
import { invalidateData } from './reactive';

interface BudgetRow {
  id: string;
  category_id: string;
  self_set_amount: number | null;
  override_amount: number | null;
  created_at: number;
  updated_at: number;
}

function mapRow(row: BudgetRow): CategoryBudget {
  return {
    id: row.id,
    categoryId: row.category_id,
    selfSetAmount: row.self_set_amount,
    overrideAmount: row.override_amount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** All category budgets, keyed by categoryId. */
export async function listCategoryBudgets(): Promise<Map<string, CategoryBudget>> {
  const rows = await getDb().getAllAsync<BudgetRow>('SELECT * FROM category_budgets');
  const map = new Map<string, CategoryBudget>();
  rows.forEach((r) => map.set(r.category_id, mapRow(r)));
  return map;
}

/**
 * Ensure a row exists for this category (no-op if it already does). The row id
 * is the categoryId itself — deterministic, so two devices that both create a
 * budget for the same category produce the same id and merge cleanly on sync.
 */
async function ensureRow(categoryId: string): Promise<void> {
  const now = Date.now();
  await getDb().runAsync(
    `INSERT OR IGNORE INTO category_budgets
       (id, category_id, self_set_amount, override_amount, created_at, updated_at)
     VALUES (?, ?, NULL, NULL, ?, ?)`,
    [categoryId, categoryId, now, now],
  );
}

/** Set (or clear, with null) the Self-Set monthly budget for a category. */
export async function setSelfSetAmount(
  categoryId: string,
  cents: number | null,
): Promise<void> {
  await ensureRow(categoryId);
  await getDb().runAsync(
    'UPDATE category_budgets SET self_set_amount = ?, updated_at = ?, dirty = 1 WHERE category_id = ?',
    [cents, Date.now(), categoryId],
  );
  invalidateData();
}

/**
 * Lock a Help Me Budget number for a category — either an accepted suggestion or
 * a custom override. Persists; never overwritten by model updates.
 */
export async function setOverrideAmount(
  categoryId: string,
  cents: number,
): Promise<void> {
  await ensureRow(categoryId);
  await getDb().runAsync(
    'UPDATE category_budgets SET override_amount = ?, updated_at = ?, dirty = 1 WHERE category_id = ?',
    [cents, Date.now(), categoryId],
  );
  invalidateData();
}

/** Clear a category's override so it follows the live suggestion again. */
export async function clearOverride(categoryId: string): Promise<void> {
  await getDb().runAsync(
    'UPDATE category_budgets SET override_amount = NULL, updated_at = ?, dirty = 1 WHERE category_id = ?',
    [Date.now(), categoryId],
  );
  invalidateData();
}
