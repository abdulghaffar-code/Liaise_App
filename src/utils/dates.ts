/**
 * Date utilities — one consistent date strategy for the whole app.
 *
 * Stored dates are ISO day strings 'YYYY-MM-DD' in LOCAL calendar terms.
 * 'YYYY-MM-DD' strings compare correctly with lexicographic ordering,
 * so SQLite range queries (BETWEEN start AND end) are safe.
 *
 * All "today"/range-boundary computation funnels through here so tests
 * can inject a fixed date and every consumer stays consistent.
 */

import {
  addDays,
  endOfMonth,
  endOfYear,
  format,
  isAfter,
  isValid,
  parse,
  parseISO,
  startOfMonth,
  startOfYear,
  subDays,
} from 'date-fns';

export const ISO_DAY_FORMAT = 'yyyy-MM-dd';

/** Today's local date as an ISO day string ('YYYY-MM-DD'). */
export function todayISO(): string {
  return format(new Date(), ISO_DAY_FORMAT);
}

/** Current local 'YYYY-MM' string. */
export function currentMonthISO(): string {
  return format(new Date(), 'yyyy-MM');
}

/** Current local year (four digits). */
export function currentYear(): number {
  return Number.parseInt(format(new Date(), 'yyyy'), 10);
}

/**
 * Normalize an unknown value to an ISO day string.
 * Accepts 'YYYY-MM-DD' or a full ISO timestamp; returns null if unusable.
 * Never trusts the device timezone: parses the literal string.
 */
export function normalizeToISODay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = parse(trimmed, ISO_DAY_FORMAT, new Date());
    return isValid(parsed) ? trimmed : null;
  }
  const iso = parseISO(trimmed);
  if (isValid(iso)) {
    return format(iso, ISO_DAY_FORMAT);
  }
  return null;
}

/** Validate a 'YYYY-MM-DD' string strictly (real calendar date). */
export function isValidISODay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return isValid(parse(value, ISO_DAY_FORMAT, new Date()));
}

/** Inclusive date-range boundaries from an ISO day. */
export function dayRange(isoDay: string): { start: string; end: string } {
  return { start: isoDay, end: isoDay };
}

/** First and last day of a 'YYYY-MM' month (handles leap years). */
export function monthRange(month: string): { start: string; end: string } {
  const base = parse(`${month}-01`, ISO_DAY_FORMAT, new Date());
  return {
    start: format(startOfMonth(base), ISO_DAY_FORMAT),
    end: format(endOfMonth(base), ISO_DAY_FORMAT),
  };
}

/** First and last day of a year ('2024' => 2024-01-01 .. 2024-12-31). */
export function yearRange(year: number): { start: string; end: string } {
  const base = new Date(year, 0, 1);
  return {
    start: format(startOfYear(base), ISO_DAY_FORMAT),
    end: format(endOfYear(base), ISO_DAY_FORMAT),
  };
}

/** Range covering the last N days inclusive of today (or given end). */
export function lastNDaysRange(days: number, endISO: string = todayISO()) {
  return { start: format(subDays(parse(endISO, ISO_DAY_FORMAT, new Date()), days - 1), ISO_DAY_FORMAT), end: endISO };
}

/** True when 'YYYY-MM-DD' falls on the first day of a month. */
export function isMonthStart(isoDay: string): boolean {
  return isoDay.endsWith('-01');
}

/** Month key ('2024-02') from an ISO day. */
export function monthKeyOf(isoDay: string): string {
  return isoDay.slice(0, 7);
}

/** Year number from an ISO day. */
export function yearOf(isoDay: string): number {
  return Number.parseInt(isoDay.slice(0, 4), 10);
}

/** Compare two ISO days chronologically (works with plain string compare). */
export function compareISODays(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Is `isoDay` strictly after `referenceISO`? */
export function isAfterDay(isoDay: string, referenceISO: string): boolean {
  return isAfter(parse(isoDay, ISO_DAY_FORMAT, new Date()), parse(referenceISO, ISO_DAY_FORMAT, new Date()));
}

/** Human display: 'Sat, 27 Sep 2026'. */
export function displayDate(isoDay: string): string {
  const parsed = parse(isoDay, ISO_DAY_FORMAT, new Date());
  if (!isValid(parsed)) return isoDay;
  return format(parsed, 'EEE, d MMM yyyy');
}

/** Human short display: '27 Sep 26'. */
export function displayDateShort(isoDay: string): string {
  const parsed = parse(isoDay, ISO_DAY_FORMAT, new Date());
  if (!isValid(parsed)) return isoDay;
  return format(parsed, 'd MMM yy');
}

/** 'Jan'..'Dec' for month index 0..11. */
export function monthName(monthIndex: number): string {
  return format(new Date(2024, monthIndex, 1), 'LLL');
}

/** Shift an ISO day by N days (positive or negative). */
export function addDaysISO(isoDay: string, days: number): string {
  return format(addDays(parse(isoDay, ISO_DAY_FORMAT, new Date()), days), ISO_DAY_FORMAT);
}
