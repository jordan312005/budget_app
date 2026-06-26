/**
 * Turns a flat list of transactions into per-category weekly spend series.
 *
 * The "week" is a calendar week, Monday–Sunday. We only ever use COMPLETED
 * weeks (the current, in-progress week is excluded so a partial week doesn't
 * drag the average down). Weeks with zero spend in a category still count as a
 * real $0 data point — see the Phase 3 spec for why.
 */
import {
  addWeeks,
  differenceInCalendarWeeks,
  parseISO,
  startOfWeek,
} from 'date-fns';

import { toISODate } from '@/dates';
import type { Transaction } from '@/types';

const WEEK_OPTS = { weekStartsOn: 1 as const }; // Monday

export interface WeekBucket {
  /** Monday of the week, YYYY-MM-DD. */
  startISO: string;
}

/**
 * The list of completed Mon–Sun weeks from the first data week up to (but not
 * including) the week containing `today`. Empty if no full week has elapsed.
 */
export function completedWeeks(firstISO: string, todayISO: string): WeekBucket[] {
  const firstMonday = startOfWeek(parseISO(firstISO), WEEK_OPTS);
  const currentMonday = startOfWeek(parseISO(todayISO), WEEK_OPTS);
  // Number of full weeks strictly before the current week.
  const count = differenceInCalendarWeeks(currentMonday, firstMonday, WEEK_OPTS);
  const buckets: WeekBucket[] = [];
  for (let i = 0; i < count; i++) {
    buckets.push({ startISO: toISODate(addWeeks(firstMonday, i)) });
  }
  return buckets;
}

/**
 * For a set of completed weeks, build `categoryId -> weekly cents[]` where each
 * array has one entry per week (in order), zero-filled. Only `expense`
 * transactions are counted. `categoryId` of null (uncategorized) is bucketed
 * under the empty-string key and can be ignored by callers.
 */
export function weeklySeriesByCategory(
  transactions: Transaction[],
  weeks: WeekBucket[],
): Map<string, number[]> {
  // Map each week's Monday to its index for O(1) lookup.
  const weekIndex = new Map<string, number>();
  weeks.forEach((w, i) => weekIndex.set(w.startISO, i));

  const series = new Map<string, number[]>();
  const ensure = (catId: string): number[] => {
    let arr = series.get(catId);
    if (!arr) {
      arr = new Array(weeks.length).fill(0);
      series.set(catId, arr);
    }
    return arr;
  };

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const monday = toISODate(startOfWeek(parseISO(tx.date), WEEK_OPTS));
    const idx = weekIndex.get(monday);
    if (idx === undefined) continue; // not in a completed week (e.g. current week)
    ensure(tx.categoryId ?? '')[idx] += tx.amount;
  }

  return series;
}
