/**
 * Resolves the budget that is actually *in effect* for a category, given the
 * global mode and the stored per-category values. This is the single place that
 * encodes the accept/override/follow rules from Phase 3, so the UI, forecasting
 * and nudges all agree on "what is this category's budget right now?".
 */
import type { BudgetMode, CategoryBudget } from '@/types';

export type BudgetState =
  | 'following' // Help Me Budget: tracking the live suggestion
  | 'locked' // Help Me Budget: a fixed number the user set/accepted
  | 'self_set' // Self-Set mode: a confirmed manual number
  | 'unset'; // no budget yet (no suggestion and nothing entered)

export interface ActiveBudget {
  /** The monthly budget in effect (cents), or null if there isn't one yet. */
  monthlyCents: number | null;
  state: BudgetState;
  /** The live suggestion (cents) for reference, even when a fixed number is in effect. */
  suggestionMonthlyCents: number | null;
}

export function resolveActiveBudget(
  mode: BudgetMode,
  budget: CategoryBudget | undefined,
  suggestionMonthlyCents: number | null,
): ActiveBudget {
  if (mode === 'self_set') {
    const monthly = budget?.selfSetAmount ?? null;
    return {
      monthlyCents: monthly,
      state: monthly != null ? 'self_set' : 'unset',
      suggestionMonthlyCents,
    };
  }

  // Help Me Budget mode.
  const override = budget?.overrideAmount ?? null;
  if (override != null) {
    return { monthlyCents: override, state: 'locked', suggestionMonthlyCents };
  }
  return {
    monthlyCents: suggestionMonthlyCents,
    state: suggestionMonthlyCents != null ? 'following' : 'unset',
    suggestionMonthlyCents,
  };
}
