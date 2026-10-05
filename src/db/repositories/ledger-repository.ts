/**
 * Ledger (customer entries) repository.
 *
 * The authoritative `totalAmount` is ALWAYS computed here from
 * rate × quantity in the service layer before insert — never trusted from UI.
 */

import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';

import { db } from '../client';
import { customers, ledgerEntries } from '../schema';
import type { LedgerEntry } from '../schema';

export interface LedgerEntryWithCustomer extends LedgerEntry {
  customerName: string;
  customerIsActive: boolean;
}

export async function createLedgerEntry(values: {
  customerId: number;
  entryDate: string;
  rate: number;
  quantity: number;
  totalAmount: number;
  notes?: string;
}): Promise<LedgerEntry> {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(ledgerEntries)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning();
  return row;
}

export async function updateLedgerEntry(
  id: number,
  values: {
    customerId?: number;
    entryDate?: string;
    rate?: number;
    quantity?: number;
    totalAmount?: number;
    notes?: string | null;
  },
): Promise<LedgerEntry | null> {
  const [row] = await db
    .update(ledgerEntries)
    .set({ ...values, updatedAt: new Date().toISOString() })
    .where(eq(ledgerEntries.id, id))
    .returning();
  return row ?? null;
}

export async function deleteLedgerEntry(id: number): Promise<boolean> {
  const result = await db.delete(ledgerEntries).where(eq(ledgerEntries.id, id));
  return (result as unknown as { changes?: number }).changes !== 0;
}

export async function getLedgerEntry(id: number): Promise<LedgerEntryWithCustomer | null> {
  const [row] = await db
    .select({ entry: ledgerEntries, customerName: customers.name, customerIsActive: customers.isActive })
    .from(ledgerEntries)
    .innerJoin(customers, eq(customers.id, ledgerEntries.customerId))
    .where(eq(ledgerEntries.id, id))
    .limit(1);
  return row ? { ...row.entry, customerName: row.customerName, customerIsActive: row.customerIsActive } : null;
}

/** Entries joined with customer name, newest first, optional date filter. */
export async function listLedgerEntries(options?: {
  customerId?: number;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}): Promise<LedgerEntryWithCustomer[]> {
  const { customerId, fromDate, toDate, limit = 500 } = options ?? {};
  const conditions = [];
  if (customerId !== undefined) conditions.push(eq(ledgerEntries.customerId, customerId));
  if (fromDate) conditions.push(gte(ledgerEntries.entryDate, fromDate));
  if (toDate) conditions.push(lte(ledgerEntries.entryDate, toDate));

  const rows = await db
    .select({ entry: ledgerEntries, customerName: customers.name, customerIsActive: customers.isActive })
    .from(ledgerEntries)
    .innerJoin(customers, eq(customers.id, ledgerEntries.customerId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(ledgerEntries.entryDate), desc(ledgerEntries.id))
    .limit(limit);

  return rows.map((r) => ({ ...r.entry, customerName: r.customerName, customerIsActive: r.customerIsActive }));
}

/** Sum of totals for a date range — aggregation stays in SQL. */
export async function sumLedgerTotals(fromDate: string, toDate: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)` })
    .from(ledgerEntries)
    .where(and(gte(ledgerEntries.entryDate, fromDate), lte(ledgerEntries.entryDate, toDate)));
  return Number(row?.total) || 0;
}

export async function countLedgerEntries(fromDate: string, toDate: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(ledgerEntries)
    .where(and(gte(ledgerEntries.entryDate, fromDate), lte(ledgerEntries.entryDate, toDate)));
  return Number(row?.count) || 0;
}
