/**
 * Ledger service — business logic for customer entries.
 *
 * The stored totalAmount is computed HERE (authoritative), never from the UI.
 * rate (paisa) × quantity (fixed-point) => total (paisa).
 */

import {
  createLedgerEntry,
  deleteLedgerEntry,
  updateLedgerEntry,
} from '@/db/repositories/ledger-repository';
import {
  createCustomerWithDefaultName,
  getCustomer,
} from '@/db/repositories/customer-repository';
import { multiplyRateQuantity } from '@/utils/money';

export interface SaveEntryInput {
  /** null means "no customer picked" — a "Customer N" is created on save. */
  customerId: number | null;
  date: string;
  rateMinor: number;
  quantityFixed: number;
  notes?: string;
}

export async function saveNewEntry(input: SaveEntryInput) {
  // Skipping the customer picker should never block saving the entry, so fall
  // back to the next free "Customer N".
  const customerId =
    input.customerId ?? (await createCustomerWithDefaultName()).id;
  const customer = await getCustomer(customerId);
  if (!customer) throw new Error('Customer not found');
  if (!customer.isActive) throw new Error('Customer is archived — reactivate to add entries');

  const totalAmount = multiplyRateQuantity(input.rateMinor, input.quantityFixed);
  return createLedgerEntry({
    customerId,
    entryDate: input.date,
    rate: input.rateMinor,
    quantity: input.quantityFixed,
    totalAmount,
    notes: input.notes,
  });
}

export async function saveEditedEntry(id: number, input: SaveEntryInput) {
  // Editing always targets an existing entry, so it already has a customer;
  // fall back to the auto-generated one only if the caller passed nothing.
  const customerId = input.customerId ?? (await createCustomerWithDefaultName()).id;
  const customer = await getCustomer(customerId);
  if (!customer) throw new Error('Customer not found');

  const totalAmount = multiplyRateQuantity(input.rateMinor, input.quantityFixed);
  const updated = await updateLedgerEntry(id, {
    customerId,
    entryDate: input.date,
    rate: input.rateMinor,
    quantity: input.quantityFixed,
    totalAmount,
    notes: input.notes ?? null,
  });
  if (!updated) throw new Error('Entry not found');
  return updated;
}

export async function removeEntry(id: number) {
  return deleteLedgerEntry(id);
}
