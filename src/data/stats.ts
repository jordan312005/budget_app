/**
 * Read-only aggregation queries for the dashboard. These only sum `expense`
 * transactions (income is tracked but not counted as "spending").
 *
 * Note: these are simple SQL aggregations. Anything that involves budgeting
 * *logic* (suggestions, forecasts, nudges) lives in `src/domain/*`, not here.
 */
import { getDb } from '@/db/client';
import type { DateRange } from '@/dates';

const EXPENSE_WHERE =
  "deleted_at IS NULL AND type = 'expense' AND date >= ? AND date <= ?";

export interface CategorySpend {
  categoryId: string | null;
  total: number; // cents
  count: number;
}

/** Total expense per category within a range, highest first. */
export async function spendingByCategory(range: DateRange): Promise<CategorySpend[]> {
  const rows = await getDb().getAllAsync<{
    category_id: string | null;
    total: number;
    count: number;
  }>(
    `SELECT category_id, sum(amount) AS total, count(*) AS count
       FROM transactions
      WHERE ${EXPENSE_WHERE}
      GROUP BY category_id`,
    [range.start, range.end],
  );
  return rows
    .map((r) => ({
      categoryId: r.category_id,
      total: Number(r.total ?? 0),
      count: Number(r.count ?? 0),
    }))
    .sort((a, b) => b.total - a.total);
}

/** Total expense within a range. */
export async function totalSpent(range: DateRange): Promise<number> {
  const row = await getDb().getFirstAsync<{ total: number | null }>(
    `SELECT sum(amount) AS total FROM transactions WHERE ${EXPENSE_WHERE}`,
    [range.start, range.end],
  );
  return Number(row?.total ?? 0);
}

export interface DaySpend {
  date: string; // YYYY-MM-DD
  total: number; // cents
}

/** Per-day expense totals within a range (only days with spend are returned). */
export async function spendingTrend(range: DateRange): Promise<DaySpend[]> {
  const rows = await getDb().getAllAsync<{ date: string; total: number }>(
    `SELECT date, sum(amount) AS total
       FROM transactions
      WHERE ${EXPENSE_WHERE}
      GROUP BY date
      ORDER BY date ASC`,
    [range.start, range.end],
  );
  return rows.map((r) => ({ date: r.date, total: Number(r.total ?? 0) }));
}
