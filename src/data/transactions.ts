/**
 * Transactions repository — the core CRUD of the app. Transactions are
 * soft-deleted so sync has tombstones and accidental deletes are recoverable.
 */
import type { SQLiteBindValue } from 'expo-sqlite';

import { getDb, newId } from '@/db/client';
import type { DateRange } from '@/dates';
import type { Transaction, TransactionSource, TransactionType } from '@/types';
import { invalidateData } from './reactive';

interface TransactionRow {
  id: string;
  amount: number;
  type: string;
  category_id: string | null;
  date: string;
  note: string | null;
  source: string;
  recurring_rule_id: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function mapRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    amount: row.amount,
    type: row.type as TransactionType,
    categoryId: row.category_id,
    date: row.date,
    note: row.note,
    source: row.source as TransactionSource,
    recurringRuleId: row.recurring_rule_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export interface TransactionFilter {
  range?: DateRange;
  categoryId?: string;
  limit?: number;
}

export async function listTransactions(
  filter: TransactionFilter = {},
): Promise<Transaction[]> {
  const where = ['deleted_at IS NULL'];
  const values: SQLiteBindValue[] = [];
  if (filter.range) {
    where.push('date >= ?', 'date <= ?');
    values.push(filter.range.start, filter.range.end);
  }
  if (filter.categoryId) {
    where.push('category_id = ?');
    values.push(filter.categoryId);
  }
  // Newest spend date first; tie-break on insertion order.
  let sql = `SELECT * FROM transactions WHERE ${where.join(' AND ')} ORDER BY date DESC, created_at DESC`;
  if (filter.limit) {
    sql += ' LIMIT ?';
    values.push(filter.limit);
  }
  const rows = await getDb().getAllAsync<TransactionRow>(sql, values);
  return rows.map(mapRow);
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  const row = await getDb().getFirstAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return row ? mapRow(row) : null;
}

export interface NewTransaction {
  amount: number; // positive cents
  type?: TransactionType;
  categoryId: string | null;
  date: string; // YYYY-MM-DD
  note?: string | null;
  source?: TransactionSource;
}

export async function createTransaction(input: NewTransaction): Promise<string> {
  const now = Date.now();
  const id = newId();
  await getDb().runAsync(
    `INSERT INTO transactions
      (id, amount, type, category_id, date, note, source, recurring_rule_id, created_at, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, 1)`,
    [
      id,
      input.amount,
      input.type ?? 'expense',
      input.categoryId,
      input.date,
      input.note ?? null,
      input.source ?? 'manual',
      now,
      now,
    ],
  );
  invalidateData();
  return id;
}

export async function updateTransaction(
  id: string,
  patch: Partial<Pick<Transaction, 'amount' | 'type' | 'categoryId' | 'date' | 'note'>>,
): Promise<void> {
  const columnMap: Record<string, string> = {
    amount: 'amount',
    type: 'type',
    categoryId: 'category_id',
    date: 'date',
    note: 'note',
  };
  const sets: string[] = [];
  const values: SQLiteBindValue[] = [];
  for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
    sets.push(`${columnMap[key]} = ?`);
    values.push(patch[key] ?? null);
  }
  if (sets.length === 0) return;
  sets.push('updated_at = ?', 'dirty = 1');
  values.push(Date.now());
  await getDb().runAsync(
    `UPDATE transactions SET ${sets.join(', ')} WHERE id = ?`,
    [...values, id],
  );
  invalidateData();
}

export async function deleteTransaction(id: string): Promise<void> {
  const now = Date.now();
  await getDb().runAsync(
    'UPDATE transactions SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
    [now, now, id],
  );
  invalidateData();
}
