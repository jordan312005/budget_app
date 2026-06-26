/**
 * Shared domain types.
 *
 * These mirror the SQLite schema (see `src/db/schema.ts`) but are the types the
 * rest of the app should import — UI, hooks, and the domain engines depend on
 * these, never on Drizzle's inferred row types directly. That keeps the storage
 * layer swappable.
 *
 * Money is always integer cents. Dates that represent "the day money was spent"
 * are `YYYY-MM-DD` strings (timezone-stable). Timestamps are epoch milliseconds.
 */

/** The whole-budget mode toggle. Global, never per-category. */
export type BudgetMode = 'self_set' | 'help_me_budget';

/** Conservativeness of the "Help Me Budget" suggestion engine. */
export type Tightness = 'tight' | 'balanced' | 'loose';

/** The unit budgets are expressed in. Monthly is primary; we break it down by week in the UI. */
export type BudgetPeriod = 'monthly' | 'weekly';

/** Whether a transaction is money out or money in. */
export type TransactionType = 'expense' | 'income';

/** How a transaction was created — useful for debugging the quick-add parser. */
export type TransactionSource = 'manual' | 'quick_add';

/** Lifecycle of a detected recurring rule. */
export type RecurringStatus = 'suggested' | 'confirmed' | 'dismissed';

export interface Settings {
  id: 'singleton';
  budgetMode: BudgetMode;
  suggestionTightness: Tightness;
  budgetPeriod: BudgetPeriod;
  currency: string;
  /** First-run timestamp — anchors the "after ~1 week of data" logic. */
  onboardedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  isDefault: boolean;
  isArchived: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Transaction {
  id: string;
  /** Always positive integer cents. `type` carries the direction. */
  amount: number;
  type: TransactionType;
  categoryId: string | null;
  /** Spend date, `YYYY-MM-DD`. */
  date: string;
  note: string | null;
  source: TransactionSource;
  recurringRuleId: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface CategoryBudget {
  id: string;
  categoryId: string;
  /** Value used in Self-Set mode (cents). Persists across mode switches. */
  selfSetAmount: number | null;
  /** Manual override in Help Me Budget mode (cents). null = use the engine's suggestion. */
  overrideAmount: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface RecurringRule {
  id: string;
  label: string;
  categoryId: string | null;
  expectedAmount: number;
  cadence: 'weekly' | 'monthly';
  nextExpectedDate: string | null;
  status: RecurringStatus;
  confidence: number | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}
