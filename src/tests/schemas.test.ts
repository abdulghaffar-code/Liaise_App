import { describe, expect, it } from 'vitest';

import {
  parseCustomerForm,
  parseEntryForm,
  parseExpenseForm,
  parseMoneyInput,
  parsePaymentForm,
  quantityInput,
} from '../validation/schemas';

describe('customerSchema', () => {
  it('accepts a valid customer', () => {
    const result = parseCustomerForm({ name: 'Ahmed', phone: '03001234567' });
    expect(result.ok).toBe(true);
  });

  it('rejects empty or whitespace-only names', () => {
    expect(parseCustomerForm({ name: '' }).ok).toBe(false);
    expect(parseCustomerForm({ name: '   ' }).ok).toBe(false);
  });

  it('trims and clears optional fields', () => {
    const result = parseCustomerForm({ name: '  Bilal ', phone: ' ' });
    expect(result.ok && result.data.name).toBe('Bilal');
    expect(result.ok && result.data.phone).toBeUndefined();
  });

  it('rejects invalid phone characters', () => {
    const result = parseCustomerForm({ name: 'A', phone: 'abc123' });
    expect(result.ok).toBe(false);
  });
});

describe('entryFormSchema', () => {
  const valid = {
    customerId: 1,
    date: '2026-09-27',
    rate: '150',
    quantity: '10',
    notes: '',
  };

  it('accepts valid entry', () => {
    const result = parseEntryForm(valid);
    expect(result.ok).toBe(true);
    expect(result.ok && result.data.rateMinor).toBe(15000);
    expect(result.ok && result.data.quantityFixed).toBe(1000);
  });

  it('rejects overflowing quantities, totals and sub-paisa entries', () => {
    expect(parseEntryForm({ ...valid, quantity: '999999999999999' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, rate: '90000000000000', quantity: '2' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, rate: '0.01', quantity: '0.01' }).ok).toBe(false);
  });

  it('rejects missing customer, bad date, zero/negative values', () => {
    expect(parseEntryForm({ ...valid, customerId: 0 }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, date: '27/09/2026' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, rate: '0' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, quantity: '0' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, rate: '-5' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, rate: 'abc' }).ok).toBe(false);
  });

  it('allows a null customer so one can be generated on save', () => {
    const result = parseEntryForm({ ...valid, customerId: null });
    expect(result.ok).toBe(true);
    expect(result.ok && result.data.customerId).toBeNull();
  });

  it('still validates the other fields when the customer is null', () => {
    expect(parseEntryForm({ ...valid, customerId: null, rate: '0' }).ok).toBe(false);
    expect(parseEntryForm({ ...valid, customerId: null, quantity: '0' }).ok).toBe(false);
  });
});

describe('paymentFormSchema', () => {
  const valid = { customerId: 1, date: '2026-09-27', amount: '1000', notes: '' };

  it('accepts valid payment', () => {
    const result = parsePaymentForm(valid);
    expect(result.ok).toBe(true);
    expect(result.ok && result.data.amountMinor).toBe(100000);
  });

  it('rejects zero or invalid amounts', () => {
    expect(parsePaymentForm({ ...valid, amount: '0' }).ok).toBe(false);
    expect(parsePaymentForm({ ...valid, amount: 'x' }).ok).toBe(false);
  });
});

describe('expense schemas', () => {
  const valid = {
    title: 'Transport',
    amount: '300',
    categoryId: 3,
    date: '2026-09-27',
    notes: '',
  };

  it('accepts valid expense', () => {
    const result = parseExpenseForm(valid);
    expect(result.ok).toBe(true);
    expect(result.ok && result.data.amountMinor).toBe(30000);
  });

  it('accepts blank or omitted titles', () => {
    for (const title of ['', '  ', undefined]) {
      const result = parseExpenseForm({ ...valid, title });
      expect(result.ok).toBe(true);
      expect(result.ok && result.data.title).toBe('');
    }
  });

  it('rejects bad amount without a title', () => {
    expect(parseExpenseForm({ ...valid, title: '', amount: '' }).ok).toBe(false);
    expect(parseExpenseForm({ ...valid, amount: '' }).ok).toBe(false);
  });

  it('allows null category for uncategorized expense', () => {
    const result = parseExpenseForm({ ...valid, categoryId: null });
    expect(result.ok).toBe(true);
  });
});

describe('parseMoneyInput helper', () => {
  it('parses or null', () => {
    expect(parseMoneyInput('150')).toBe(15000);
    expect(parseMoneyInput('abc')).toBeNull();
  });
});

describe('quantityInput', () => {
  it('validates quantity text', () => {
    expect(quantityInput.safeParse('2.5').success).toBe(true);
    expect(quantityInput.safeParse('-1').success).toBe(false);
    expect(quantityInput.safeParse('').success).toBe(false);
  });
});
