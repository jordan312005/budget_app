/**
 * The "Help Me Budget" recommendation engine.
 *
 * Pure logic: give it transactions + categories + the slider setting and today's
 * date, and it returns a suggested monthly budget per category, each with a
 * confidence level, a stability read, and a plain-language explanation. It never
 * touches the database or UI.
 *
 * See the Phase 3 spec for the reasoning behind every choice here. In short:
 *   - analyse spending in completed Mon–Sun weeks (zero weeks included),
 *   - slider picks average / average+15% / peak week,
 *   - convert weekly → monthly with 4.345 weeks/month, round to the nearest $1,
 *   - confidence from (#weeks of data, how consistent the spending is),
 *   - stability from how much the number moved vs last week.
 */
import { differenceInCalendarDays, parseISO } from 'date-fns';

import { formatCents } from '@/money';
import type { Category, Tightness, Transaction } from '@/types';
import {
  coefficientOfVariation,
  maxOf,
  mean,
  minOf,
} from './statistics';
import { completedWeeks, weeklySeriesByCategory } from './weeks';

/** Average weeks per month (365.25 / 12 / 7). */
export const WEEKS_PER_MONTH = 4.345;

export type Confidence = 'low' | 'medium' | 'high';
export type Stability = 'steady' | 'adjusting';

export interface CategorySuggestion {
  categoryId: string;
  /** Average weekly spend over completed weeks (cents). */
  weeklyAverageCents: number;
  weeklyMinCents: number;
  weeklyMaxCents: number;
  /** Weekly budget after applying the slider (cents). */
  weeklySuggestedCents: number;
  /** Monthly budget, rounded to the nearest dollar (cents). The headline number. */
  monthlySuggestedCents: number;
  completedWeeks: number;
  confidence: Confidence;
  /** null when there isn't enough history (n < 2) to judge movement. */
  stability: Stability | null;
  /** Plain-language explanation, ready to show in the UI. */
  reasoning: string;
}

export interface BudgetSuggestions {
  status: 'gathering' | 'ready';
  /** Inclusive day span from first transaction to today. */
  daysOfData: number;
  completedWeeks: number;
  firstDataDate: string | null;
  /** Only categories that have spend in completed weeks. Sorted high → low. */
  suggestions: CategorySuggestion[];
}

export interface EngineInput {
  transactions: Transaction[];
  categories: Category[];
  tightness: Tightness;
  todayISO: string;
  currency?: string;
}

/** Apply the global slider to a category's weekly stats → a weekly budget (cents). */
function applySlider(
  weekly: number[],
  tightness: Tightness,
): number {
  const avg = mean(weekly);
  switch (tightness) {
    case 'tight':
      return avg;
    case 'balanced':
      return avg * 1.15; // moderate +15% cushion
    case 'loose':
      return maxOf(weekly); // budget to your highest week
  }
}

function roundToDollar(cents: number): number {
  return Math.round(cents / 100) * 100;
}

/**
 * Confidence from amount of data and consistency.
 *   - `n`           total completed weeks in the window
 *   - `activeWeeks` weeks that actually had spend in this category
 *   - `cv`          coefficient of variation (lower = steadier)
 * A category with spend in only one week is preliminary no matter how many weeks
 * have elapsed — otherwise three $0 weeks would masquerade as "data".
 */
function confidenceFor(n: number, activeWeeks: number, cv: number): Confidence {
  if (n <= 1 || activeWeeks <= 1) return 'low';
  const steady = cv <= 0.25;
  const volatile = cv > 0.6;
  if (n >= 4) {
    if (steady) return 'high';
    return 'medium'; // 4+ weeks but some swing
  }
  // n is 2 or 3
  if (volatile) return 'low';
  return 'medium';
}

function buildReasoning(
  s: Omit<CategorySuggestion, 'reasoning'>,
  tightness: Tightness,
  currency: string,
): string {
  const fmt = (c: number) => formatCents(c, { currency });
  const weeks = s.completedWeeks;
  const range =
    s.weeklyMinCents === s.weeklyMaxCents
      ? ''
      : ` (ranged ${fmt(s.weeklyMinCents)}–${fmt(s.weeklyMaxCents)})`;

  const base = `Based on your last ${weeks} week${weeks === 1 ? '' : 's'}, you averaged ${fmt(
    s.weeklyAverageCents,
  )}/week${range}.`;

  let sliderLine: string;
  if (tightness === 'tight') {
    sliderLine = `Tight matches your average → ${fmt(s.weeklySuggestedCents)}/week.`;
  } else if (tightness === 'balanced') {
    sliderLine = `Balanced adds a 15% cushion → ${fmt(s.weeklySuggestedCents)}/week.`;
  } else {
    sliderLine = `Loose budgets to your highest week → ${fmt(s.weeklySuggestedCents)}/week.`;
  }

  const stabilityLine =
    s.stability === 'steady'
      ? ' This number has held steady recently.'
      : s.stability === 'adjusting'
        ? ' Still adjusting as more data comes in.'
        : '';

  return `${base} ${sliderLine}${stabilityLine}`;
}

export function computeBudgetSuggestions(input: EngineInput): BudgetSuggestions {
  const { transactions, categories, tightness, todayISO, currency = 'USD' } = input;
  const expenses = transactions.filter((t) => t.type === 'expense');

  if (expenses.length === 0) {
    return { status: 'gathering', daysOfData: 0, completedWeeks: 0, firstDataDate: null, suggestions: [] };
  }

  const firstDataDate = expenses.reduce(
    (min, t) => (t.date < min ? t.date : min),
    expenses[0].date,
  );
  const daysOfData =
    differenceInCalendarDays(parseISO(todayISO), parseISO(firstDataDate)) + 1;

  const weeks = completedWeeks(firstDataDate, todayISO);
  const n = weeks.length;

  // Not ready: need at least one completed week AND ~a week of data.
  if (n === 0 || daysOfData < 7) {
    return { status: 'gathering', daysOfData, completedWeeks: n, firstDataDate, suggestions: [] };
  }

  const seriesByCategory = weeklySeriesByCategory(expenses, weeks);
  const knownCategoryIds = new Set(categories.map((c) => c.id));
  const suggestions: CategorySuggestion[] = [];

  for (const [categoryId, weekly] of seriesByCategory) {
    // Skip uncategorized and categories no longer present.
    if (categoryId === '' || !knownCategoryIds.has(categoryId)) continue;
    const avg = mean(weekly);
    if (avg === 0) continue; // spend only in the current (excluded) week — no history yet

    const weeklySuggested = applySlider(weekly, tightness);
    const monthlySuggested = roundToDollar(weeklySuggested * WEEKS_PER_MONTH);
    const cv = coefficientOfVariation(weekly);
    const activeWeeks = weekly.filter((w) => w > 0).length;
    const confidence = confidenceFor(n, activeWeeks, cv);

    // Stability: compare the suggestion now vs. with last week's data dropped.
    let stability: Stability | null = null;
    if (n >= 2) {
      const prevWeekly = applySlider(weekly.slice(0, n - 1), tightness);
      if (prevWeekly > 0) {
        const change = Math.abs(weeklySuggested - prevWeekly) / prevWeekly;
        stability = change < 0.1 ? 'steady' : 'adjusting';
      }
    }

    const partial: Omit<CategorySuggestion, 'reasoning'> = {
      categoryId,
      weeklyAverageCents: Math.round(avg),
      weeklyMinCents: minOf(weekly),
      weeklyMaxCents: maxOf(weekly),
      weeklySuggestedCents: Math.round(weeklySuggested),
      monthlySuggestedCents: monthlySuggested,
      completedWeeks: n,
      confidence,
      stability,
    };

    suggestions.push({
      ...partial,
      reasoning: buildReasoning(partial, tightness, currency),
    });
  }

  suggestions.sort((a, b) => b.monthlySuggestedCents - a.monthlySuggestedCents);

  return { status: 'ready', daysOfData, completedWeeks: n, firstDataDate, suggestions };
}
