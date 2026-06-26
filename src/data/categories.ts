/**
 * Categories repository. Categories are soft-deleted / archivable so historical
 * transactions keep a valid reference.
 */
import type { SQLiteBindValue } from 'expo-sqlite';

import { getDb, newId } from '@/db/client';
import type { Category } from '@/types';
import { invalidateData } from './reactive';

interface CategoryRow {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  sort_order: number;
  is_default: number;
  is_archived: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function mapRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sort_order,
    isDefault: row.is_default === 1,
    isArchived: row.is_archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

/** List categories, excluding soft-deleted (and by default archived) ones. */
export async function listCategories(
  options: { includeArchived?: boolean } = {},
): Promise<Category[]> {
  const { includeArchived = false } = options;
  const where = includeArchived
    ? 'deleted_at IS NULL'
    : 'deleted_at IS NULL AND is_archived = 0';
  const rows = await getDb().getAllAsync<CategoryRow>(
    `SELECT * FROM categories WHERE ${where} ORDER BY sort_order ASC, name ASC`,
  );
  return rows.map(mapRow);
}

export async function createCategory(input: {
  name: string;
  icon?: string | null;
  color?: string | null;
}): Promise<string> {
  const now = Date.now();
  const id = newId();
  // New categories sort after existing ones.
  const existing = await listCategories({ includeArchived: true });
  const sortOrder = existing.length;
  await getDb().runAsync(
    `INSERT INTO categories
      (id, name, icon, color, sort_order, is_default, is_archived, created_at, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, NULL, 1)`,
    [id, input.name.trim(), input.icon ?? null, input.color ?? null, sortOrder, now, now],
  );
  invalidateData();
  return id;
}

export async function updateCategory(
  id: string,
  patch: Partial<Pick<Category, 'name' | 'icon' | 'color' | 'sortOrder' | 'isArchived'>>,
): Promise<void> {
  const sets: string[] = [];
  const values: SQLiteBindValue[] = [];
  if (patch.name !== undefined) {
    sets.push('name = ?');
    values.push(patch.name.trim());
  }
  if (patch.icon !== undefined) {
    sets.push('icon = ?');
    values.push(patch.icon);
  }
  if (patch.color !== undefined) {
    sets.push('color = ?');
    values.push(patch.color);
  }
  if (patch.sortOrder !== undefined) {
    sets.push('sort_order = ?');
    values.push(patch.sortOrder);
  }
  if (patch.isArchived !== undefined) {
    sets.push('is_archived = ?');
    values.push(patch.isArchived ? 1 : 0);
  }
  if (sets.length === 0) return;
  sets.push('updated_at = ?', 'dirty = 1');
  values.push(Date.now());
  await getDb().runAsync(
    `UPDATE categories SET ${sets.join(', ')} WHERE id = ?`,
    [...values, id],
  );
  invalidateData();
}

/** Soft-delete a category. Existing transactions keep their category_id. */
export async function deleteCategory(id: string): Promise<void> {
  const now = Date.now();
  await getDb().runAsync(
    'UPDATE categories SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
    [now, now, id],
  );
  invalidateData();
}
