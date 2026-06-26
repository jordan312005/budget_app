/**
 * Short-term cash-flow forecast.
 *
 * Projects spending to the end of the current month and compares it to the
 * ACTIVE budget (mode-agnostic — it just reads whatever budget is in effect).
 * For each budgeted category:
 *
 *   projected = spent_so_far + recent_daily_pace × days_left + upcoming_recurring
 *
 * "Recent pace" is the trailing-14-day average of NON-recurring spend (recurring
 * charges are excluded here and added back explicitly so they aren't counted
 * twice). The result always carries a plain-language explanation. See Phase 5.
 */
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  isAfter,
  parseISO,
  startOfMonth,
  subDays,
} from 'date-fns';

import { formatDateLabel, toISODate } from '@/dates';
import { formatCents } from '@/money';
import type { RecurringRule, Transaction } from '@/types';

const PACE_WINDOW_DAYS = 14;

export interface CategoryForecast {
  categoryId: string;
  budgetCents: number;
  spentCents: number;
  projectedCents: number;
  /** projected − budget (positive = projected to overspend this category). */
  overByCents: number;
}

export interface UpcomingCharge {
  ruleId: string;
  label: string;
  amountCents: number;
  dateISO: string;
  categoryId: string | null;
}

export interface Forecast {
  status: 'ok' | 'no_budget';
  monthEndISO: string;
  daysRemaining: number;
  totalBudgetCents: number;
  projectedTotalCents: number;
  /** budget − projected (negative = on track to go over). */
  positionCents: number;
  /** Day the running projection passes the budget, or null if it never does. */
  crossingDateISO: string | null;
  perCategory: CategoryForecast[];
  upcoming: UpcomingCharge[];
  explanation: string;
}

export interface ForecastInput {
  transactions: Transaction[];
  /** categoryId → active monthly budget (cents). Only budgeted categories. */
  activeBudgets: Map<string, number>;
  /** Confirmed recurring rules only. */
  confirmedRecurring: RecurringRule[];
  /** categoryId → display name, used to name drivers in the explanation. */
  categoryNames: Map<string, string>;
  todayISO: string;
  currency?: string;
}

/** Future occurrences of a rule within (today, end], in date order. */
function occurrencesInWindow(
  rule: RecurringRule,
  today: Date,
  end: Date,
): Date[] {
  if (!rule.nextExpectedDate) return [];
  const step = (d: Date) => (rule.cadence === 'weekly' ? addDays(d, 7) : addMonths(d, 1));
  let d = parseISO(rule.nextExpectedDate);
  // Advance to the first occurrence strictly after today.
  let guard = 0;
  while (!isAfter(d, today) && guard++ < 400) d = step(d);
  const out: Date[] = [];
  while (!isAfter(d, end) && guard++ < 400) {
    out.push(d);
    d = step(d);
  }
  return out;
}

export function computeForecast(input: ForecastInput): Forecast {
  const {
    transactions,
    activeBudgets,
    confirmedRecurring,
    categoryNames,
    todayISO,
    currency = 'USD',
  } = input;
  const today = parseISO(todayISO);
  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);
  const monthEndISO = toISODate(monthEnd);
  const daysRemaining = differenceInCalendarDays(monthEnd, today);
  const paceWindowStart = toISODate(subDays(today, PACE_WINDOW_DAYS - 1));
  const monthStartISO = toISODate(monthStart);

  const totalBudget = [...activeBudgets.values()].reduce((a, b) => a + b, 0);
  if (totalBudget <= 0) {
    return {
      status: 'no_budget',
      monthEndISO,
      daysRemaining,
      totalBudgetCents: 0,
      projectedTotalCents: 0,
      positionCents: 0,
      crossingDateISO: null,
      perCategory: [],
      upcoming: [],
      explanation: 'Set a budget to see a forecast for the rest of the month.',
    };
  }

  const expenses = transactions.filter((t) => t.type === 'expense');

  // Per-category spent-so-far (this month) and recent non-recurring daily pace.
  const spent = new Map<string, number>();
  const paceTotalByCat = new Map<string, number>();
  for (const tx of expenses) {
    if (!tx.categoryId || !activeBudgets.has(tx.categoryId)) continue;
    if (tx.date >= monthStartISO && tx.date <= todayISO) {
      spent.set(tx.categoryId, (spent.get(tx.categoryId) ?? 0) + tx.amount);
    }
    if (!tx.recurringRuleId && tx.date >= paceWindowStart && tx.date <= todayISO) {
      paceTotalByCat.set(tx.categoryId, (paceTotalByCat.get(tx.categoryId) ?? 0) + tx.amount);
    }
  }

  // Upcoming recurring charges within the remaining window.
  const upcoming: UpcomingCharge[] = [];
  const recurringByDate = new Map<string, number>();
  const upcomingByCat = new Map<string, number>();
  for (const rule of confirmedRecurring) {
    if (rule.status !== 'confirmed') continue;
    if (!rule.categoryId || !activeBudgets.has(rule.categoryId)) continue;
    for (const d of occurrencesInWindow(rule, today, monthEnd)) {
      const dISO = toISODate(d);
      upcoming.push({
        ruleId: rule.id,
        label: rule.label,
        amountCents: rule.expectedAmount,
        dateISO: dISO,
        categoryId: rule.categoryId,
      });
      recurringByDate.set(dISO, (recurringByDate.get(dISO) ?? 0) + rule.expectedAmount);
      upcomingByCat.set(
        rule.categoryId,
        (upcomingByCat.get(rule.categoryId) ?? 0) + rule.expectedAmount,
      );
    }
  }

  // Per-category projection.
  const perCategory: CategoryForecast[] = [];
  for (const [categoryId, budgetCents] of activeBudgets) {
    const spentCents = spent.get(categoryId) ?? 0;
    const dailyPace = (paceTotalByCat.get(categoryId) ?? 0) / PACE_WINDOW_DAYS;
    const projectedCents = Math.round(
      spentCents + dailyPace * daysRemaining + (upcomingByCat.get(categoryId) ?? 0),
    );
    perCategory.push({
      categoryId,
      budgetCents,
      spentCents,
      projectedCents,
      overByCents: projectedCents - budgetCents,
    });
  }
  perCategory.sort((a, b) => b.overByCents - a.overByCents);

  const projectedTotal = perCategory.reduce((a, c) => a + c.projectedCents, 0);
  const positionCents = totalBudget - projectedTotal;

  // Crossing date: walk the running projection forward day by day.
  const spentTotal = perCategory.reduce((a, c) => a + c.spentCents, 0);
  const paceTotal = [...paceTotalByCat.values()].reduce((a, b) => a + b, 0) / PACE_WINDOW_DAYS;
  let crossingDateISO: string | null = null;
  let cum = spentTotal;
  if (cum >= totalBudget) {
    crossingDateISO = todayISO;
  } else {
    let cursor = today;
    for (let i = 0; i < daysRemaining; i++) {
      cursor = addDays(cursor, 1);
      const dISO = toISODate(cursor);
      cum += paceTotal + (recurringByDate.get(dISO) ?? 0);
      if (cum >= totalBudget) {
        crossingDateISO = dISO;
        break;
      }
    }
  }

  const explanation = buildExplanation(
    { positionCents, crossingDateISO, perCategory, upcoming, monthEndISO },
    currency,
    categoryNames,
  );

  return {
    status: 'ok',
    monthEndISO,
    daysRemaining,
    totalBudgetCents: totalBudget,
    projectedTotalCents: projectedTotal,
    positionCents,
    crossingDateISO,
    perCategory,
    upcoming,
    explanation,
  };
}

function buildExplanation(
  f: Pick<Forecast, 'positionCents' | 'crossingDateISO' | 'perCategory' | 'upcoming' | 'monthEndISO'>,
  currency: string,
  categoryNames: Map<string, string>,
): string {
  const fmt = (c: number) => formatCents(c, { currency });

  if (f.positionCents >= 0) {
    return `On track to finish about ${fmt(f.positionCents)} under budget by ${formatDateLabel(
      f.monthEndISO,
    )} at your recent pace.`;
  }

  const overBy = -f.positionCents;
  const when = f.crossingDateISO ? ` by ${formatDateLabel(f.crossingDateISO)}` : ' by month-end';

  // Drivers: the category projected furthest over + the biggest upcoming charge.
  const drivers: string[] = [];
  const worst = f.perCategory.find((c) => c.overByCents > 0);
  if (worst) {
    drivers.push(`${categoryNames.get(worst.categoryId) ?? 'one category'} running ahead`);
  }
  const bigCharge = [...f.upcoming].sort((a, b) => b.amountCents - a.amountCents)[0];
  if (bigCharge) {
    drivers.push(`the ${bigCharge.label} charge on ${formatDateLabel(bigCharge.dateISO)}`);
  }

  const driverText = drivers.length ? ` — mainly ${drivers.join(' and ')}` : '';
  return `On track to be about ${fmt(overBy)} over${when}${driverText}.`;
}
