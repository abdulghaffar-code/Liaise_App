import { describe, expect, it } from 'vitest';

import {
  addMoney,
  formatAmount,
  formatBalance,
  formatCurrency,
  formatQuantity,
  multiplyRateQuantity,
  parseAmountToMinorUnits,
  parseQuantity,
  subtractMoney,
  sumMoney,
} from '../utils/money';

describe('formatAmount', () => {
  it('formats whole rupees', () => {
    expect(formatAmount(150000)).toBe('1,500.00');
  });

  it('formats paisa remainder', () => {
    expect(formatAmount(125050)).toBe('1,250.50');
  });

  it('formats zero', () => {
    expect(formatAmount(0)).toBe('0.00');
  });

  it('formats negatives', () => {
    expect(formatAmount(-50050)).toBe('-500.50');
  });

  it('rejects non-integer paisa (float money forbidden)', () => {
    expect(() => formatAmount(1250.5)).toThrow();
  });
});

describe('formatCurrency / formatBalance', () => {
  it('prefixes currency symbol', () => {
    expect(formatCurrency(125050)).toBe('Rs 1,250.50');
  });

  it('marks negative balances as credit', () => {
    expect(formatBalance(-50000)).toBe('Rs 500.00 (credit)');
    expect(formatBalance(50000)).toBe('Rs 500.00');
  });
});

describe('parseAmountToMinorUnits', () => {
  it('parses plain rupees', () => {
    expect(parseAmountToMinorUnits('1250')).toBe(125000);
  });

  it('parses decimals', () => {
    expect(parseAmountToMinorUnits('1250.5')).toBe(125050);
    expect(parseAmountToMinorUnits('0.99')).toBe(99);
  });

  it('parses comma separators and currency symbols', () => {
    expect(parseAmountToMinorUnits('1,250.50')).toBe(125050);
    expect(parseAmountToMinorUnits('Rs 300')).toBe(30000);
  });

  it('parses numbers from code', () => {
    expect(parseAmountToMinorUnits(300)).toBe(30000);
  });

  it('rejects empty and invalid input', () => {
    expect(parseAmountToMinorUnits('')).toBeNull();
    expect(parseAmountToMinorUnits('  ')).toBeNull();
    expect(parseAmountToMinorUnits('abc')).toBeNull();
    expect(parseAmountToMinorUnits('12.345')).toBeNull(); // > 2dp
    expect(parseAmountToMinorUnits('-')).toBeNull();
    expect(parseAmountToMinorUnits(Number.NaN)).toBeNull();
  });

  it('parses negatives (credit balances)', () => {
    expect(parseAmountToMinorUnits('-500')).toBe(-50000);
  });

  it('handles very large amounts safely', () => {
    expect(parseAmountToMinorUnits('99999999999.99')).toBe(9999999999999);
  });
});

describe('parseQuantity / formatQuantity', () => {
  it('parses whole quantities', () => {
    expect(parseQuantity('10')).toBe(1000);
  });

  it('parses decimal quantities', () => {
    expect(parseQuantity('2.5')).toBe(250);
    expect(parseQuantity('2.25')).toBe(225);
  });

  it('rejects invalid quantities', () => {
    expect(parseQuantity('999999999999999')).toBeNull();
    expect(parseQuantity('9'.repeat(400))).toBeNull();
    expect(parseQuantity('')).toBeNull();
    expect(parseQuantity('abc')).toBeNull();
    expect(parseQuantity('1.234')).toBeNull();
    expect(parseQuantity('-5')).toBeNull(); // quantities non-negative
  });

  it('round-trips format', () => {
    expect(formatQuantity(parseQuantity('2.5')!)).toBe('2.5');
    expect(formatQuantity(parseQuantity('10')!)).toBe('10');
    expect(formatQuantity(225)).toBe('2.25');
    expect(formatQuantity(1000)).toBe('10');
  });
});

describe('multiplyRateQuantity', () => {
  it('rejects totals outside safe storage range instead of saving zero', () => {
    expect(() => multiplyRateQuantity(Number.MAX_SAFE_INTEGER, 200)).toThrow('too large');
  });

  it('keeps large intermediate products exact and rounds to the nearest paisa', () => {
    expect(multiplyRateQuantity(100000000000001, 101)).toBe(101000000000001);
    expect(multiplyRateQuantity(1, 50)).toBe(1);
    expect(multiplyRateQuantity(1, 49)).toBe(0);
  });
  it('computes spec case: 150 x 10 = 1500', () => {
    expect(multiplyRateQuantity(15000, 1000)).toBe(150000);
  });

  it('computes spec case: 200 x 5 = 1000', () => {
    expect(multiplyRateQuantity(20000, 500)).toBe(100000);
  });

  it('handles decimal quantity', () => {
    // 150.00 x 2.5 = 375.00
    expect(multiplyRateQuantity(15000, 250)).toBe(37500);
  });

  it('handles decimal rate', () => {
    // 125.50 x 4 = 502.00
    expect(multiplyRateQuantity(12550, 400)).toBe(50200);
  });

  it('stays exact with awkward paisa values (no float drift)', () => {
    // 0.10 x 3 = 0.30 — classic float failure case
    expect(multiplyRateQuantity(10, 300)).toBe(30);
    // 19.99 x 3 = 59.97
    expect(multiplyRateQuantity(1999, 300)).toBe(5997);
  });
});

describe('money arithmetic', () => {
  it('adds and subtracts exactly', () => {
    expect(addMoney(150000, 100000)).toBe(250000);
    expect(subtractMoney(250000, 50000)).toBe(200000);
  });

  it('sums lists', () => {
    expect(sumMoney([150000, 100000, 30000])).toBe(280000);
    expect(sumMoney([])).toBe(0);
  });

  it('avoids classic floating point bug', () => {
    // 0.1 + 0.2 !== 0.3 in floats; integers are exact
    expect(addMoney(10, 20)).toBe(30);
  });
});
