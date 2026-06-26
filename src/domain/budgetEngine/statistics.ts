/**
 * Small, dependency-free statistics helpers used by the budget engine.
 * All inputs/outputs are plain numbers (cents). Kept separate so the math is
 * easy to read and test in isolation.
 */

export function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

export function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : sum(xs) / xs.length;
}

export function maxOf(xs: number[]): number {
  return xs.length === 0 ? 0 : Math.max(...xs);
}

export function minOf(xs: number[]): number {
  return xs.length === 0 ? 0 : Math.min(...xs);
}

/** Population standard deviation (we have the whole history, not a sample). */
export function populationStdDev(xs: number[]): number {
  if (xs.length === 0) return 0;
  const m = mean(xs);
  const variance = mean(xs.map((x) => (x - m) ** 2));
  return Math.sqrt(variance);
}

/**
 * Coefficient of variation = stddev / mean. A unitless measure of how "swingy"
 * spending is, independent of magnitude. Returns 0 when there is no spend.
 */
export function coefficientOfVariation(xs: number[]): number {
  const m = mean(xs);
  if (m === 0) return 0;
  return populationStdDev(xs) / m;
}
