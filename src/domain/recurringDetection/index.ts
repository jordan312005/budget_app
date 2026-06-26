/**
 * Recurring-charge detection.
 *
 * Scans transactions for groups that look like subscriptions/recurring bills:
 * similar amount + similar description, repeating on a regular interval. Returns
 * *candidates* only — nothing is persisted or applied until the user confirms.
 *
 * Heuristic, offline, and deliberately conservative (needs ≥3 occurrences so we
 * can actually see an interval). See the Phase 5 spec.
 */
import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

import { toISODate } from '@/dates';
import type { Category, RecurringRule, Transaction } from '@/types';
import { mean, populationStdDev } from '@/domain/budgetEngine/statistics';

export interface RecurringCandidate {
  /** Stable-ish key for dedup against existing rules. */
  key: string;
  label: string;
  categoryId: string | null;
  expectedAmountCents: number;
  cadence: 'weekly' | 'monthly';
  nextExpectedDate: string;
  confidence: number; // 0–1
  occurrences: number;
  /** Transaction ids in this cluster (linked to the rule when confirmed). */
  memberTxIds: string[];
}

const AMOUNT_TOLERANCE = 0.05; // ±5%

function normalizeNote(note: string | null): string {
  return (note ?? '').trim().toLowerCase();
}

/** Map a typical gap (days) to a supported cadence, or null if it fits none. */
function classifyCadence(
  medianGap: number,
): { cadence: 'weekly' | 'monthly'; intervalDays: number } | null {
  if (medianGap >= 5 && medianGap <= 10) return { cadence: 'weekly', intervalDays: 7 };
  if (medianGap >= 24 && medianGap <= 35) return { cadence: 'monthly', intervalDays: 30 };
  return null;
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Does an existing rule already cover this cluster (confirmed OR dismissed)? */
function matchesExistingRule(
  expectedAmount: number,
  cadence: string,
  categoryId: string | null,
  rules: RecurringRule[],
): boolean {
  return rules.some(
    (r) =>
      r.cadence === cadence &&
      r.categoryId === categoryId &&
      Math.abs(r.expectedAmount - expectedAmount) / expectedAmount <= AMOUNT_TOLERANCE,
  );
}

export function detectRecurring(
  transactions: Transaction[],
  existingRules: RecurringRule[],
  categories: Category[],
  todayISO: string,
): RecurringCandidate[] {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  // 1. Group by description (or category if no note), ignoring already-linked tx.
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.recurringRuleId) continue; // already part of a known rule
    const note = normalizeNote(tx.note);
    const key = note !== '' ? `note:${note}` : `cat:${tx.categoryId ?? 'none'}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(tx);
  }

  const candidates: RecurringCandidate[] = [];

  for (const [key, group] of groups) {
    // 2. Within a group, cluster by amount (±5%).
    const byAmount = [...group].sort((a, b) => a.amount - b.amount);
    let cluster: Transaction[] = [];
    let refAmount = 0;

    const flush = () => {
      if (cluster.length >= 3) {
        const cand = evaluateCluster(cluster, key, existingRules, categoryName, todayISO);
        if (cand) candidates.push(cand);
      }
      cluster = [];
    };

    for (const tx of byAmount) {
      if (cluster.length === 0) {
        cluster = [tx];
        refAmount = tx.amount;
      } else if (Math.abs(tx.amount - refAmount) / refAmount <= AMOUNT_TOLERANCE) {
        cluster.push(tx);
      } else {
        flush();
        cluster = [tx];
        refAmount = tx.amount;
      }
    }
    flush();
  }

  // Strongest first.
  return candidates.sort((a, b) => b.confidence - a.confidence);
}

function evaluateCluster(
  cluster: Transaction[],
  key: string,
  existingRules: RecurringRule[],
  categoryName: Map<string, string>,
  todayISO: string,
): RecurringCandidate | null {
  // 3. Sort by date, measure the gaps between occurrences.
  const dated = [...cluster].sort((a, b) => a.date.localeCompare(b.date));
  const gaps: number[] = [];
  for (let i = 1; i < dated.length; i++) {
    gaps.push(differenceInCalendarDays(parseISO(dated[i].date), parseISO(dated[i - 1].date)));
  }
  const medGap = median(gaps);
  const cadence = classifyCadence(medGap);
  if (!cadence) return null;

  // 4. Require reasonably consistent intervals.
  const gapMean = mean(gaps);
  const gapCV = gapMean === 0 ? 1 : populationStdDev(gaps) / gapMean;
  if (gapCV > 0.4) return null;

  const expectedAmount = Math.round(median(cluster.map((t) => t.amount)));
  const categoryId = dated[0].categoryId;
  if (matchesExistingRule(expectedAmount, cadence.cadence, categoryId, existingRules)) {
    return null;
  }

  const lastDate = dated[dated.length - 1].date;
  const nextExpectedDate = toISODate(addDays(parseISO(lastDate), cadence.intervalDays));

  // 5. Confidence from how many occurrences and how tight the intervals are.
  const consistencyBonus = gapCV <= 0.15 ? 0.3 : gapCV <= 0.3 ? 0.15 : 0;
  const confidence = Math.min(
    0.95,
    0.45 + 0.1 * Math.min(dated.length - 3, 3) + consistencyBonus,
  );

  const noteLabel = normalizeNote(dated[0].note);
  const label =
    noteLabel !== ''
      ? noteLabel.charAt(0).toUpperCase() + noteLabel.slice(1)
      : (categoryId && categoryName.get(categoryId)) || 'Recurring charge';

  return {
    key,
    label,
    categoryId,
    expectedAmountCents: expectedAmount,
    cadence: cadence.cadence,
    nextExpectedDate,
    confidence,
    occurrences: dated.length,
    memberTxIds: dated.map((t) => t.id),
  };
}
