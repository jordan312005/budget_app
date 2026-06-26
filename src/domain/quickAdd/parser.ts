/**
 * Natural-language quick-add parser.
 *
 * Turns a single typed phrase into the fields of a transaction so adding an
 * expense takes one line of typing. Examples:
 *
 *   "coffee 12"            -> { amount: 1200, category: Food,      note: "coffee" }
 *   "spent $40 on gas"     -> { amount: 4000, category: Transport, note: "gas" }
 *   "netflix 15.99"        -> { amount: 1599, category: Subscriptions, note: "netflix" }
 *   "23.50 groceries"      -> { amount: 2350, category: Groceries, note: "groceries" }
 *
 * This is intentionally rule-based, not an LLM call: it must be instant and work
 * fully offline. It returns a *best guess* — the Add screen pre-fills the form
 * with it and the user confirms, so wrong guesses are cheap to fix.
 */
import { parseAmountToCents } from '@/money';
import type { Category } from '@/types';

export interface QuickAddResult {
  /** Parsed amount in cents, or null if none found. */
  amount: number | null;
  /** Best-guess category id from the provided list, or null. */
  categoryId: string | null;
  /** Name of the guessed category (for showing in the confirm UI). */
  categoryName: string | null;
  /** Leftover descriptive text to use as the note, or null. */
  note: string | null;
}

/**
 * Keyword -> default-category-name aliases. Matched against the user's actual
 * categories by name, so if they renamed/removed a category the alias simply
 * won't resolve. Lowercase keys.
 */
const KEYWORD_ALIASES: Record<string, string> = {
  // Food
  coffee: 'Food', lunch: 'Food', dinner: 'Food', breakfast: 'Food',
  restaurant: 'Food', snack: 'Food', takeout: 'Food', pizza: 'Food', food: 'Food',
  // Groceries
  groceries: 'Groceries', grocery: 'Groceries', supermarket: 'Groceries',
  // Transport
  gas: 'Transport', fuel: 'Transport', uber: 'Transport', lyft: 'Transport',
  taxi: 'Transport', bus: 'Transport', train: 'Transport', parking: 'Transport',
  transport: 'Transport',
  // Subscriptions
  netflix: 'Subscriptions', spotify: 'Subscriptions', subscription: 'Subscriptions',
  hulu: 'Subscriptions', disney: 'Subscriptions', icloud: 'Subscriptions',
  // Entertainment
  movie: 'Entertainment', movies: 'Entertainment', cinema: 'Entertainment',
  concert: 'Entertainment', game: 'Entertainment', games: 'Entertainment',
  // Shopping
  amazon: 'Shopping', clothes: 'Shopping', shoes: 'Shopping', shopping: 'Shopping',
  // Health
  pharmacy: 'Health', doctor: 'Health', gym: 'Health', medicine: 'Health',
  // Bills
  rent: 'Bills', electricity: 'Bills', water: 'Bills', internet: 'Bills',
  phone: 'Bills', bill: 'Bills',
};

/** Words that carry no meaning for matching and should be dropped from the note. */
const FILLER_WORDS = new Set([
  'spent', 'spend', 'paid', 'pay', 'bought', 'buy', 'got', 'for', 'on', 'at',
  'a', 'an', 'the', 'of', 'to', 'in', 'with', 'my', 'some',
]);

export function parseQuickAdd(input: string, categories: Category[]): QuickAddResult {
  const raw = input.trim();
  if (raw === '') {
    return { amount: null, categoryId: null, categoryName: null, note: null };
  }

  // 1. Extract the first money-looking number, e.g. "$12", "40", "15.99".
  const amountMatch = raw.match(/\$?\s?(\d+(?:[.,]\d{1,2})?)/);
  const amount = amountMatch ? parseAmountToCents(amountMatch[1]) : null;

  // 2. Remove the matched amount so it doesn't end up in the note.
  const withoutAmount = amountMatch
    ? raw.replace(amountMatch[0], ' ')
    : raw;

  // 3. Tokenize the rest; keep original casing for the note.
  const words = withoutAmount
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length > 0);

  // 4. Find a category: prefer an exact match against the user's category names,
  //    then fall back to the keyword alias table.
  const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  let matched: Category | null = null;

  for (const word of words) {
    const lower = word.toLowerCase();
    if (byName.has(lower)) {
      matched = byName.get(lower)!;
      break;
    }
    const aliasTarget = KEYWORD_ALIASES[lower];
    if (aliasTarget && byName.has(aliasTarget.toLowerCase())) {
      matched = byName.get(aliasTarget.toLowerCase())!;
      break;
    }
  }

  // 5. The note is the descriptive words minus pure filler. If everything was
  //    filler/amount, leave it null.
  const noteWords = words.filter((w) => !FILLER_WORDS.has(w.toLowerCase()));
  const note = noteWords.length > 0 ? noteWords.join(' ') : null;

  return {
    amount,
    categoryId: matched?.id ?? null,
    categoryName: matched?.name ?? null,
    note,
  };
}
