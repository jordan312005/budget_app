/**
 * Behavioral nudges.
 *
 * Flags spending that deviates from the user's OWN pattern (not just "over
 * budget"), each paired with the number behind it. Deliberately scoped to a few
 * high-signal alerts. See Phase 5.
 *
 * Two kinds:
 *   1. Pace spike — this week's spend is already ≥2× a typical week for a category.
 *   2. Budget burn — the forecast projects a category to blow its budget.
 */
import { weekRange } from '@/dates';
import type { Forecast } from '@/domain/forecasting';
import { formatCents } from '@/money';
import type { Category, Transaction } from '@/types';
import { completedWeeks, weeklySeriesByCategory } from '@/domain/budgetEngine/weeks';
import { mean } from '@/domain/budgetEngine/statistics';

/** A category whose typical week is below this isn't worth nudging about. */
const MIN_TYPICAL_CENTS = 1000; // $10
const SPIKE_MULTIPLE = 2;

export interface Nudge {
  id: string;
  categoryId?: string;
  title: string;
  detail: string;
  /** Higher = show first. */
  rank: number;
}

export interface NudgeInput {
  transactions: Transaction[];
  categories: Category[];
  activeBudgets: Map<string, number>;
  forecast: Forecast | null;
  todayISO: string;
  currency?: string;
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function computeNudges(input: NudgeInput): Nudge[] {
  const { transactions, categories, forecast, todayISO, currency = 'USD' } = input;
  const fmt = (c: number) => formatCents(c, { currency });
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));
  const expenses = transactions.filter((t) => t.type === 'expense');
  const nudges: Nudge[] = [];

  // --- 1. Pace spike -------------------------------------------------------
  if (expenses.length > 0) {
    const firstDate = expenses.reduce((m, t) => (t.date < m ? t.date : m), expenses[0].date);
    const weeks = completedWeeks(firstDate, todayISO);
    const series = weeklySeriesByCategory(expenses, weeks);

    // This week's spend so far, per category.
    const thisWeek = weekRange(todayISO);
    const spentThisWeek = new Map<string, number>();
    for (const tx of expenses) {
      if (!tx.categoryId) continue;
      if (tx.date >= thisWeek.start && tx.date <= todayISO) {
        spentThisWeek.set(tx.categoryId, (spentThisWeek.get(tx.categoryId) ?? 0) + tx.amount);
      }
    }

    for (const [categoryId, current] of spentThisWeek) {
      const weekly = series.get(categoryId) ?? [];
      const nonZero = weekly.filter((w) => w > 0);
      // Typical = median of weekly history (mean as fallback before ~3 weeks).
      const typical = nonZero.length >= 3 ? median(weekly) : mean(weekly);
      if (typical < MIN_TYPICAL_CENTS) continue;
      if (current >= SPIKE_MULTIPLE * typical) {
        const ratio = current / typical;
        nudges.push({
          id: `spike-${categoryId}`,
          categoryId,
          title: `${nameOf.get(categoryId) ?? 'A category'} is running hot`,
          detail: `You've spent ${ratio.toFixed(1)}× your typical week on ${
            nameOf.get(categoryId) ?? 'this category'
          } — ${fmt(current)} so far vs ~${fmt(Math.round(typical))}/week typical.`,
          rank: 1000 + ratio * 10,
        });
      }
    }
  }

  // --- 2. Budget burn (from the forecast) ----------------------------------
  if (forecast && forecast.status === 'ok') {
    for (const c of forecast.perCategory) {
      if (c.overByCents > 0 && c.budgetCents > 0) {
        nudges.push({
          id: `burn-${c.categoryId}`,
          categoryId: c.categoryId,
          title: `Heading over on ${nameOf.get(c.categoryId) ?? 'a category'}`,
          detail: `At this pace you'll pass your ${
            nameOf.get(c.categoryId) ?? 'category'
          } budget by about ${fmt(c.overByCents)} before month-end.`,
          rank: 500 + c.overByCents / 100,
        });
      }
    }
  }

  // Strongest first, keep it to the top few so it never feels naggy.
  return nudges.sort((a, b) => b.rank - a.rank).slice(0, 3);
}
