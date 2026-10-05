/**
 * Payment service.
 *
 * OVERPAYMENT POLICY (documented decision, spec §17):
 * Overpayments ARE allowed. A payment larger than the outstanding balance
 * results in a NEGATIVE outstanding (credit) which is displayed as
 * "Rs X (credit)". This keeps history truthful (money really changed hands)
 * instead of silently clamping.
 */

import { getCustomerWithSummary } from '@/db/repositories/customer-repository';
import { createPayment, deletePayment, getPayment, updatePayment } from '@/db/repositories/payment-repository';

export interface SavePaymentInput {
  customerId: number;
  date: string;
  amountMinor: number;
  notes?: string;
}

export async function saveNewPayment(input: SavePaymentInput) {
  const summary = await getCustomerWithSummary(input.customerId);
  if (!summary) throw new Error('Customer not found');

  return createPayment({
    customerId: input.customerId,
    paymentDate: input.date,
    amount: input.amountMinor,
    notes: input.notes,
  });
}

export async function saveEditedPayment(id: number, input: SavePaymentInput) {
  const updated = await updatePayment(id, {
    customerId: input.customerId,
    paymentDate: input.date,
    amount: input.amountMinor,
    notes: input.notes ?? null,
  });
  if (!updated) throw new Error('Payment not found');
  return updated;
}

export async function removePayment(id: number) {
  return deletePayment(id);
}

/** Current outstanding for the receive-payment preview screens. */
export async function getOutstanding(customerId: number, excludePaymentId: number | null = null): Promise<number> {
  const summary = await getCustomerWithSummary(customerId);
  const original = excludePaymentId === null ? null : await getPayment(excludePaymentId);
  return (summary?.outstandingMinor ?? 0)
    + (original?.customerId === customerId ? original.amount : 0);
}
