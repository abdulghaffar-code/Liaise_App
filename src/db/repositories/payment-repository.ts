/**
 * Payment repository — money received from customers.
 */

import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';

import { db } from '../client';
import { customers, payments } from '../schema';
import type { Payment } from '../schema';

export interface PaymentWithCustomer extends Payment {
  customerName: string;
}

export async function createPayment(values: {
  customerId: number;
  paymentDate: string;
  amount: number;
  notes?: string;
}): Promise<Payment> {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(payments)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning();
  return row;
}

export async function updatePayment(
  id: number,
  values: {
    customerId?: number;
    paymentDate?: string;
    amount?: number;
    notes?: string | null;
  },
): Promise<Payment | null> {
  const [row] = await db
    .update(payments)
    .set({ ...values, updatedAt: new Date().toISOString() })
    .where(eq(payments.id, id))
    .returning();
  return row ?? null;
}

export async function deletePayment(id: number): Promise<boolean> {
  const result = await db.delete(payments).where(eq(payments.id, id));
  return (result as unknown as { changes?: number }).changes !== 0;
}

export async function getPayment(id: number): Promise<PaymentWithCustomer | null> {
  const [row] = await db
    .select({ payment: payments, customerName: customers.name })
    .from(payments)
    .innerJoin(customers, eq(customers.id, payments.customerId))
    .where(eq(payments.id, id))
    .limit(1);
  return row ? { ...row.payment, customerName: row.customerName } : null;
}

export async function listPayments(options?: {
  customerId?: number;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}): Promise<PaymentWithCustomer[]> {
  const { customerId, fromDate, toDate, limit = 500 } = options ?? {};
  const conditions = [];
  if (customerId !== undefined) conditions.push(eq(payments.customerId, customerId));
  if (fromDate) conditions.push(gte(payments.paymentDate, fromDate));
  if (toDate) conditions.push(lte(payments.paymentDate, toDate));

  const rows = await db
    .select({ payment: payments, customerName: customers.name })
    .from(payments)
    .innerJoin(customers, eq(customers.id, payments.customerId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(payments.paymentDate), desc(payments.id))
    .limit(limit);

  return rows.map((r) => ({ ...r.payment, customerName: r.customerName }));
}

export async function sumPayments(fromDate: string, toDate: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`COALESCE(SUM(${payments.amount}), 0)` })
    .from(payments)
    .where(and(gte(payments.paymentDate, fromDate), lte(payments.paymentDate, toDate)));
  return Number(row?.total) || 0;
}
