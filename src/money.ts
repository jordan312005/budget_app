/**
 * Money helpers. The entire app stores money as integer cents to avoid floating
 * point rounding bugs. Convert to/from cents only at the UI boundary.
 */

/** Parse a user-typed amount like "12", "12.5", "$1,234.56" into integer cents. */
export function parseAmountToCents(input: string): number | null {
  if (input == null) return null;
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (cleaned === '' || cleaned === '.') return null;
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

/** Format integer cents as a currency string, e.g. 1250 -> "$12.50". */
export function formatCents(
  cents: number,
  options: { currency?: string; showCents?: boolean } = {},
): string {
  const { currency = 'USD', showCents = true } = options;
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(dollars);
}

/** Compact format for charts/labels, e.g. 1250 -> "$12", 123456 -> "$1,235". */
export function formatCentsCompact(cents: number, currency = 'USD'): string {
  return formatCents(cents, { currency, showCents: false });
}
