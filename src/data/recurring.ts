/**
 * Recurring rules repository. Detected candidates (see
 * src/domain/recurringDetection) become rows here once the user confirms or
 * dismisses them. Confirmed rules feed the forecast; dismissed rows exist only
 * so detection stops re-suggesting the same thing.
 */
import { getDb, newId } from '@/db/client';
import type { RecurringCandidate } from '@/domain/recurringDetection';
import type { RecurringRule, RecurringStatus } from '@/types';
import { invalidateData } from './reactive';

interface RecurringRow {
  id: string;
  label: string;
  category_id: string | null;
  expected_amount: number;
  cadence: string;
  next_expected_date: string | null;
  status: string;
  confidence: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function mapRow(row: RecurringRow): RecurringRule {
  return {
    id: row.id,
    label: row.label,
    categoryId: row.category_id,
    expectedAmount: row.expected_amount,
    cadence: row.cadence as RecurringRule['cadence'],
    nextExpectedDate: row.next_expected_date,
    status: row.status as RecurringStatus,
    confidence: row.confidence,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

/** All non-deleted rules (any status). */
export async function listRecurringRules(): Promise<RecurringRule[]> {
  const rows = await getDb().getAllAsync<RecurringRow>(
    'SELECT * FROM recurring_rules WHERE deleted_at IS NULL ORDER BY next_expected_date',
  );
  return rows.map(mapRow);
}

async function insertRule(
  candidate: RecurringCandidate,
  status: RecurringStatus,
): Promise<string> {
  const now = Date.now();
  const id = newId();
  await getDb().runAsync(
    `INSERT INTO recurring_rules
      (id, label, category_id, expected_amount, cadence, next_expected_date, status, confidence, created_at, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)`,
    [
      id,
      candidate.label,
      candidate.categoryId,
      candidate.expectedAmountCents,
      candidate.cadence,
      candidate.nextExpectedDate,
      status,
      candidate.confidence,
      now,
      now,
    ],
  );
  return id;
}

/** Confirm a detected candidate as a real recurring rule, and link its tx to it. */
export async function confirmCandidate(candidate: RecurringCandidate): Promise<void> {
  const ruleId = await insertRule(candidate, 'confirmed');
  if (candidate.memberTxIds.length > 0) {
    const placeholders = candidate.memberTxIds.map(() => '?').join(', ');
    await getDb().runAsync(
      `UPDATE transactions SET recurring_rule_id = ?, updated_at = ?, dirty = 1 WHERE id IN (${placeholders})`,
      [ruleId, Date.now(), ...candidate.memberTxIds],
    );
  }
  invalidateData();
}

/** Dismiss a candidate so detection won't suggest it again. */
export async function dismissCandidate(candidate: RecurringCandidate): Promise<void> {
  await insertRule(candidate, 'dismissed');
  invalidateData();
}

/** Stop treating a rule as recurring (soft-delete + unlink its transactions). */
export async function deleteRecurringRule(id: string): Promise<void> {
  const now = Date.now();
  await getDb().runAsync(
    'UPDATE recurring_rules SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
    [now, now, id],
  );
  await getDb().runAsync(
    'UPDATE transactions SET recurring_rule_id = NULL, updated_at = ?, dirty = 1 WHERE recurring_rule_id = ?',
    [now, id],
  );
  invalidateData();
}
