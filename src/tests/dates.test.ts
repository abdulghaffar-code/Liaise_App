import { describe, expect, it } from 'vitest';

import {
  addDaysISO,
  compareISODays,
  displayDate,
  isValidISODay,
  monthKeyOf,
  monthRange,
  normalizeToISODay,
  todayISO,
  yearOf,
  yearRange,
} from '../utils/dates';

describe('normalizeToISODay / isValidISODay', () => {
  it('accepts plain ISO days', () => {
    expect(normalizeToISODay('2026-09-27')).toBe('2026-09-27');
    expect(isValidISODay('2026-09-27')).toBe(true);
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidISODay('2026-02-30')).toBe(false);
    expect(isValidISODay('2026-13-01')).toBe(false);
    expect(normalizeToISODay('not-a-date')).toBeNull();
    expect(normalizeToISODay(42)).toBeNull();
  });

  it('normalizes full ISO timestamps to local day', () => {
    expect(normalizeToISODay('2026-09-27T10:30:00.000Z')).toBe('2026-09-27');
  });
});

describe('monthRange', () => {
  it('handles 31-day months', () => {
    expect(monthRange('2026-01')).toEqual({ start: '2026-01-01', end: '2026-01-31' });
  });

  it('handles 30-day months', () => {
    expect(monthRange('2026-04')).toEqual({ start: '2026-04-01', end: '2026-04-30' });
  });

  it('handles non-leap February', () => {
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });

  it('handles leap-year February', () => {
    expect(monthRange('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
  });

  it('handles year boundary December', () => {
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(monthRange('2027-01')).toEqual({ start: '2027-01-01', end: '2027-01-31' });
  });
});

describe('yearRange', () => {
  it('covers full year', () => {
    expect(yearRange(2024)).toEqual({ start: '2024-01-01', end: '2024-12-31' });
  });
});

describe('helpers', () => {
  it('todayISO matches YYYY-MM-DD shape', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('compares ISO days chronologically', () => {
    expect(compareISODays('2025-12-31', '2026-01-01')).toBe(-1);
    expect(compareISODays('2026-01-01', '2025-12-31')).toBe(1);
    expect(compareISODays('2026-01-01', '2026-01-01')).toBe(0);
  });

  it('extracts month key and year', () => {
    expect(monthKeyOf('2026-09-27')).toBe('2026-09');
    expect(yearOf('2026-09-27')).toBe(2026);
  });

  it('adds days across month boundary', () => {
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDaysISO('2026-02-01', -1)).toBe('2026-01-31');
    expect(addDaysISO('2024-02-28', 1)).toBe('2024-02-29'); // leap year
  });

  it('formats display dates', () => {
    expect(displayDate('2026-09-27')).toBe('Sun, 27 Sep 2026');
  });
});
