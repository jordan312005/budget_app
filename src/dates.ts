/**
 * Date helpers. Spend dates are stored as `YYYY-MM-DD` strings so they are not
 * affected by timezones. We use date-fns for the actual calendar math.
 */
import {
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';

/** Today as a `YYYY-MM-DD` string in local time. */
export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/** Convert a Date to a `YYYY-MM-DD` string. */
export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/** Parse a `YYYY-MM-DD` string to a Date at local midnight. */
export function fromISODate(iso: string): Date {
  return parseISO(iso);
}

/** Human-friendly label for a stored date, e.g. "Jun 25". */
export function formatDateLabel(iso: string): string {
  return format(parseISO(iso), 'MMM d');
}

export interface DateRange {
  /** Inclusive start, `YYYY-MM-DD`. */
  start: string;
  /** Inclusive end, `YYYY-MM-DD`. */
  end: string;
}

/** The calendar month containing `iso` (defaults to today). */
export function monthRange(iso: string = todayISO()): DateRange {
  const d = parseISO(iso);
  return { start: toISODate(startOfMonth(d)), end: toISODate(endOfMonth(d)) };
}

/** The week (Mon–Sun) containing `iso` (defaults to today). */
export function weekRange(iso: string = todayISO()): DateRange {
  const d = parseISO(iso);
  return {
    start: toISODate(startOfWeek(d, { weekStartsOn: 1 })),
    end: toISODate(endOfWeek(d, { weekStartsOn: 1 })),
  };
}

/** A rolling window of the last `days` days, ending today (inclusive). */
export function lastNDaysRange(days: number, iso: string = todayISO()): DateRange {
  const end = parseISO(iso);
  return { start: toISODate(subDays(end, days - 1)), end: toISODate(end) };
}
