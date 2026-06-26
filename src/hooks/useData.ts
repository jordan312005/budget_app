/**
 * React hooks over the repository layer. Components use these instead of calling
 * repositories directly, so every read is reactive (re-runs on any write).
 */
import { useMemo } from 'react';

import { listCategoryBudgets } from '@/data/budgets';
import { listCategories } from '@/data/categories';
import { useReactiveQuery } from '@/data/reactive';
import { getSettings } from '@/data/settings';
import {
  spendingByCategory,
  spendingTrend,
  totalSpent,
  type CategorySpend,
  type DaySpend,
} from '@/data/stats';
import { listRecurringRules } from '@/data/recurring';
import { listTransactions, type TransactionFilter } from '@/data/transactions';
import { todayISO, type DateRange } from '@/dates';
import {
  computeBudgetSuggestions,
  resolveActiveBudget,
  type BudgetSuggestions,
} from '@/domain/budgetEngine';
import { computeForecast, type Forecast } from '@/domain/forecasting';
import { computeNudges, type Nudge } from '@/domain/nudges';
import { detectRecurring, type RecurringCandidate } from '@/domain/recurringDetection';
import type { Category, CategoryBudget, Settings, Transaction } from '@/types';

export function useSettings() {
  return useReactiveQuery<Settings>(() => getSettings(), []);
}

export function useCategories(includeArchived = false) {
  return useReactiveQuery<Category[]>(
    () => listCategories({ includeArchived }),
    [includeArchived],
  );
}

/** Map of category id -> Category, for resolving names/colors on transactions. */
export function useCategoryMap(includeArchived = true) {
  const { data: categories } = useCategories(includeArchived);
  return useMemo(() => {
    const map = new Map<string, Category>();
    (categories ?? []).forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);
}

export function useTransactions(filter: TransactionFilter = {}) {
  // Deps are the primitive parts of the filter so the query re-runs when they change.
  return useReactiveQuery<Transaction[]>(
    () => listTransactions(filter),
    [filter.range?.start, filter.range?.end, filter.categoryId, filter.limit],
  );
}

export interface DashboardData {
  total: number;
  byCategory: CategorySpend[];
  trend: DaySpend[];
}

export interface BudgetView {
  settings: Settings;
  categories: Category[];
  budgets: Map<string, CategoryBudget>;
  suggestions: BudgetSuggestions;
}

/**
 * Everything the Budget screen needs: settings, categories, stored budget rows,
 * and the freshly-computed engine suggestions. The engine itself is pure — this
 * hook just feeds it the current data.
 */
export function useBudgetView() {
  return useReactiveQuery<BudgetView>(async () => {
    const [settings, categories, transactions, budgets] = await Promise.all([
      getSettings(),
      listCategories(),
      listTransactions({}),
      listCategoryBudgets(),
    ]);
    const suggestions = computeBudgetSuggestions({
      transactions,
      categories,
      tightness: settings.suggestionTightness,
      todayISO: todayISO(),
      currency: settings.currency,
    });
    return { settings, categories, budgets, suggestions };
  }, []);
}

export interface InsightsView {
  settings: Settings;
  categories: Category[];
  activeBudgets: Map<string, number>;
  forecast: Forecast;
  nudges: Nudge[];
  recurringCandidates: RecurringCandidate[];
}

/**
 * Forecast + nudges + recurring candidates for the dashboard. Resolves the
 * active budget per category (mode-aware) and feeds the pure domain engines.
 */
export function useInsights() {
  return useReactiveQuery<InsightsView>(async () => {
    const today = todayISO();
    const [settings, categories, transactions, budgets, rules] = await Promise.all([
      getSettings(),
      listCategories(),
      listTransactions({}),
      listCategoryBudgets(),
      listRecurringRules(),
    ]);

    const suggestions = computeBudgetSuggestions({
      transactions,
      categories,
      tightness: settings.suggestionTightness,
      todayISO: today,
      currency: settings.currency,
    });
    const suggMonthly = new Map(
      suggestions.suggestions.map((s) => [s.categoryId, s.monthlySuggestedCents]),
    );

    const activeBudgets = new Map<string, number>();
    for (const cat of categories) {
      const active = resolveActiveBudget(
        settings.budgetMode,
        budgets.get(cat.id),
        suggMonthly.get(cat.id) ?? null,
      );
      if (active.monthlyCents != null) activeBudgets.set(cat.id, active.monthlyCents);
    }

    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
    const confirmedRecurring = rules.filter((r) => r.status === 'confirmed');

    const forecast = computeForecast({
      transactions,
      activeBudgets,
      confirmedRecurring,
      categoryNames,
      todayISO: today,
      currency: settings.currency,
    });
    const nudges = computeNudges({
      transactions,
      categories,
      activeBudgets,
      forecast,
      todayISO: today,
      currency: settings.currency,
    });
    const recurringCandidates = detectRecurring(transactions, rules, categories, today);

    return { settings, categories, activeBudgets, forecast, nudges, recurringCandidates };
  }, []);
}

export function useDashboard(range: DateRange) {
  return useReactiveQuery<DashboardData>(
    async () => {
      const [total, byCategory, trend] = await Promise.all([
        totalSpent(range),
        spendingByCategory(range),
        spendingTrend(range),
      ]);
      return { total, byCategory, trend };
    },
    [range.start, range.end],
  );
}
