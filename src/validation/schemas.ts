/**
 * Validation — single source of truth for all form validation.
 *
 * Each `parse*Form` function returns a discriminated result. Raw zod
 * schemas are still exported for the schema tests, but form code uses
 * the parse functions, which guarantee well-typed domain values
 * (integer minor units, fixed-point quantities, ISO day strings).
 */

import { z } from 'zod';

import { isValidISODay } from '@/utils/dates';
import { multiplyRateQuantity, parseAmountToMinorUnits, parseQuantity } from '@/utils/money';

/** Required: positive integer customer id (0 means "none selected"). */
export const customerIdField = z
  .number({ message: 'Select a customer' })
  .int()
  .positive('Select a customer');

export const isoDateField = z
  .string()
  .refine((v) => isValidISODay(v), 'Enter a valid date');

export const quantityInput = z
  .string()
  .trim()
  .min(1, 'Quantity is required')
  .refine((v) => parseQuantity(v) !== null, 'Invalid quantity (max 2 decimals)')
  .refine((v) => (parseQuantity(v) ?? 0) > 0, 'Quantity must be greater than 0');

/** Positive money string -> integer minor units. */
export function moneyInput(message = 'Enter a valid amount') {
  return z
    .string()
    .trim()
    .min(1, message)
    .refine((v) => parseAmountToMinorUnits(v) !== null, message)
    .refine((v) => (parseAmountToMinorUnits(v) ?? 0) > 0, 'Must be greater than 0')
    .transform((v) => parseAmountToMinorUnits(v) as number);
}

/** Parses arbitrary money input to minor units or null (no positivity rule). */
export function parseMoneyInput(input: string): number | null {
  return parseAmountToMinorUnits(input);
}

/* ------------------------------------------------------------------ */
/* Customer                                                            */
/* ------------------------------------------------------------------ */

export const customerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^[0-9+\-\s()]{3,20}$/.test(v),
      'Invalid phone number',
    )
    .transform((v) => (v !== '' ? v : undefined)),
  address: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
});

export type CustomerFormInput = z.input<typeof customerSchema>;
export type CustomerFormOutput = z.output<typeof customerSchema>;

export function parseCustomerForm(input: {
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
}): { ok: true; data: CustomerFormOutput } | { ok: false; message: string } {
  const result = customerSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues.find((i) => i.path.length > 0);
    return { ok: false, message: issue?.message ?? 'Invalid customer details' };
  }
  return { ok: true, data: result.data };
}

/* ------------------------------------------------------------------ */
/* Ledger entry                                                        */
/* ------------------------------------------------------------------ */

export const entryFormSchema = z.object({
  // Optional for entries: saving without a customer auto-creates the next
  // "Customer N" (see ledger-service.saveNewEntry).
  customerId: customerIdField.nullable(),
  date: isoDateField,
  rate: moneyInput('Enter a valid rate'),
  quantity: quantityInput,
  notes: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
});

export type EntryFormInput = z.input<typeof entryFormSchema>;
export type EntryFormOutput = z.output<typeof entryFormSchema>;

export interface ParsedEntryForm {
  /** null means "no customer picked yet" — resolved on save. */
  customerId: number | null;
  date: string;
  rateMinor: number;
  quantityFixed: number;
  notes?: string;
}

export function parseEntryForm(input: {
  customerId: number | null;
  date: string;
  rate: string;
  quantity: string;
  notes?: string;
}): { ok: true; data: ParsedEntryForm } | { ok: false; message: string } {
  const customerId =
    input.customerId === null ? null : customerIdField.safeParse(input.customerId);
  if (customerId !== null && !customerId.success) {
    return { ok: false, message: 'Select a customer' };
  }

  const date = isoDateField.safeParse(input.date);
  if (!date.success) return { ok: false, message: 'Enter a valid date' };

  const rate = moneyInput('Enter a valid rate').safeParse(input.rate);
  if (!rate.success) {
    return { ok: false, message: rate.error.issues[0]?.message ?? 'Invalid rate' };
  }

  const quantity = quantityInput.safeParse(input.quantity);
  if (!quantity.success) {
    return { ok: false, message: quantity.error.issues[0]?.message ?? 'Invalid quantity' };
  }

  try {
    if (multiplyRateQuantity(rate.data, parseQuantity(input.quantity)!) <= 0) {
      return { ok: false, message: 'Entry total must be at least Rs 0.01' };
    }
  } catch {
    return { ok: false, message: 'Entry total is too large. Reduce the rate or quantity.' };
  }

  return {
    ok: true,
    data: {
      customerId: customerId === null ? null : customerId.data,
      date: date.data,
      rateMinor: rate.data,
      quantityFixed: parseQuantity(input.quantity) as number,
      notes: input.notes?.trim() ? input.notes.trim() : undefined,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Payment                                                             */
/* ------------------------------------------------------------------ */

export const paymentFormSchema = z.object({
  customerId: customerIdField,
  date: isoDateField,
  amount: moneyInput('Enter a valid amount'),
  notes: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
});

export interface ParsedPaymentForm {
  customerId: number;
  date: string;
  amountMinor: number;
  notes?: string;
}

export function parsePaymentForm(input: {
  customerId: number;
  date: string;
  amount: string;
  notes?: string;
}): { ok: true; data: ParsedPaymentForm } | { ok: false, message: string } {
  const customerId = customerIdField.safeParse(input.customerId);
  if (!customerId.success) return { ok: false, message: 'Select a customer' };

  const date = isoDateField.safeParse(input.date);
  if (!date.success) return { ok: false, message: 'Enter a valid date' };

  const amount = moneyInput('Enter a valid amount').safeParse(input.amount);
  if (!amount.success) {
    return { ok: false, message: amount.error.issues[0]?.message ?? 'Invalid amount' };
  }

  return {
    ok: true,
    data: {
      customerId: customerId.data,
      date: date.data,
      amountMinor: amount.data,
      notes: input.notes?.trim() ? input.notes.trim() : undefined,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Expense                                                             */
/* ------------------------------------------------------------------ */

export const addExpenseSchema = z.object({
  title: z.string().trim().default(''),
  amount: moneyInput('Enter a valid amount'),
  categoryId: z.number().int().positive('Select a category'),
  date: isoDateField,
  notes: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
});

export const editExpenseSchema = addExpenseSchema.extend({
  categoryId: z.number().int().positive('Select a category').nullable(),
});

export interface ParsedExpenseForm {
  title: string;
  amountMinor: number;
  categoryId: number | null;
  date: string;
  notes?: string;
}

export function parseExpenseForm(input: {
  title?: string;
  amount: string;
  categoryId: number | null;
  date: string;
  notes?: string;
}): { ok: true; data: ParsedExpenseForm } | { ok: false, message: string } {
  const title = addExpenseSchema.shape.title.safeParse(input.title);
  if (!title.success) return { ok: false, message: 'Enter a valid title' };

  const amount = moneyInput('Enter a valid amount').safeParse(input.amount);
  if (!amount.success) {
    return { ok: false, message: amount.error.issues[0]?.message ?? 'Invalid amount' };
  }

  if (!isValidISODay(input.date)) return { ok: false, message: 'Enter a valid date' };

  return {
    ok: true,
    data: {
      title: title.data,
      amountMinor: amount.data,
      categoryId: input.categoryId && input.categoryId > 0 ? input.categoryId : null,
      date: input.date,
      notes: input.notes?.trim() ? input.notes.trim() : undefined,
    },
  };
}
