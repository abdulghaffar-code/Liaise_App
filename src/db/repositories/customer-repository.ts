/**
 * Customer repository — all customer SQL lives here, never in UI.
 *
 * List/search queries aggregate outstanding balances directly in SQL so we
 * never load the whole ledger into JS.
 */

import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm';

import type { Customer } from '../schema';
import { db } from '../client';
import { customers, ledgerEntries, payments } from '../schema';

export interface CustomerWithSummary {
  customer: Customer;
  /** Gross business (sum of ledger totals) in paisa. */
  businessMinor: number;
  /** Payments received in paisa. */
  paidMinor: number;
  /** businessMinor - paidMinor in paisa (negative = credit). */
  outstandingMinor: number;
  /** ISO day of most recent ledger entry or payment; null if none. */
  lastActivityDate: string | null;
  entryCount: number;
  latestRate: number | null;
  latestQuantity: number | null;
}

/** Full aggregate for one customer (used by detail screen). */
export async function getCustomerWithSummary(customerId: number): Promise<CustomerWithSummary | null> {
  const [row] = await db
    .select({
      customer: customers,
      latestRate: sql<number | null>`(SELECT le.rate FROM ledger_entries le WHERE le.customerId = ${customers.id} ORDER BY le.entryDate DESC, le.id DESC LIMIT 1)`,
      latestQuantity: sql<number | null>`(SELECT le.quantity FROM ledger_entries le WHERE le.customerId = ${customers.id} ORDER BY le.entryDate DESC, le.id DESC LIMIT 1)`,
      businessMinor: sql<number>`COALESCE((SELECT SUM(${ledgerEntries.totalAmount}) FROM ${ledgerEntries} WHERE ${ledgerEntries.customerId} = ${customerId}), 0)`,
      paidMinor: sql<number>`COALESCE((SELECT SUM(${payments.amount}) FROM ${payments} WHERE ${payments.customerId} = ${customerId}), 0)`,
      entryCount: sql<number>`(SELECT COUNT(*) FROM ${ledgerEntries} WHERE ${ledgerEntries.customerId} = ${customerId})`,
      lastEntry: sql<string | null>`(SELECT MAX(${ledgerEntries.entryDate}) FROM ${ledgerEntries} WHERE ${ledgerEntries.customerId} = ${customerId})`,
      lastPayment: sql<string | null>`(SELECT MAX(${payments.paymentDate}) FROM ${payments} WHERE ${payments.customerId} = ${customerId})`,
    })
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1);

  if (!row) return null;
  return withSummary(row);
}

/**
 * List customers with summary data. Active customers by default; archived
 * ones can be shown explicitly. Search matches name (and phone when given).
 */
export async function listCustomers(options?: {
  search?: string;
  includeArchived?: boolean;
  onlyArchived?: boolean;
  limit?: number;
}): Promise<CustomerWithSummary[]> {
  const { search, includeArchived = false, onlyArchived = false, limit = 500 } = options ?? {};

  const conditions = [];
  if (onlyArchived) conditions.push(eq(customers.isActive, false));
  else if (!includeArchived) conditions.push(eq(customers.isActive, true));
  if (search && search.trim() !== '') {
    const term = `%${search.trim()}%`;
    conditions.push(or(like(customers.name, term), like(customers.phone, term)));
  }

  const rows = await db
    .select({
      customer: customers,
      latestRate: sql<number | null>`(SELECT le.rate FROM ledger_entries le WHERE le.customerId = ${customers.id} ORDER BY le.entryDate DESC, le.id DESC LIMIT 1)`,
      latestQuantity: sql<number | null>`(SELECT le.quantity FROM ledger_entries le WHERE le.customerId = ${customers.id} ORDER BY le.entryDate DESC, le.id DESC LIMIT 1)`,
      businessMinor: sql<number>`COALESCE((SELECT SUM(le.totalAmount) FROM ledger_entries le WHERE le.customerId = ${customers.id}), 0)`,
      paidMinor: sql<number>`COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.customerId = ${customers.id}), 0)`,
      entryCount: sql<number>`(SELECT COUNT(*) FROM ledger_entries le WHERE le.customerId = ${customers.id})`,
      lastEntry: sql<string | null>`(SELECT MAX(le.entryDate) FROM ledger_entries le WHERE le.customerId = ${customers.id})`,
      lastPayment: sql<string | null>`(SELECT MAX(p.paymentDate) FROM payments p WHERE p.customerId = ${customers.id})`,
    })
    .from(customers)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(customers.name))
    .limit(limit);

  return rows.map(withSummary);
}

function withSummary(row: {
  customer: Customer;
  businessMinor: number;
  paidMinor: number;
  entryCount: number;
  latestRate: number | null;
  latestQuantity: number | null;
  lastEntry: string | null;
  lastPayment: string | null;
}): CustomerWithSummary {
  const business = Number(row.businessMinor) || 0;
  const paid = Number(row.paidMinor) || 0;
  return {
    customer: row.customer,
    latestRate: row.latestRate === null ? null : Number(row.latestRate),
    latestQuantity: row.latestQuantity === null ? null : Number(row.latestQuantity),
    businessMinor: business,
    paidMinor: paid,
    outstandingMinor: business - paid,
    lastActivityDate: [row.lastEntry, row.lastPayment]
      .filter((d): d is string => d !== null)
      .sort()
      .pop() ?? null,
    entryCount: Number(row.entryCount) || 0,
  };
}

export async function getCustomer(id: number): Promise<Customer | null> {
  const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return row ?? null;
}

export async function createCustomer(values: {
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
}): Promise<Customer> {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(customers)
    .values({ ...values, isActive: true, createdAt: now, updatedAt: now })
    .returning();
  return row;
}

export async function updateCustomer(
  id: number,
  values: { name?: string; phone?: string | null; address?: string | null; notes?: string | null },
): Promise<Customer | null> {
  const [row] = await db
    .update(customers)
    .set({ ...values, updatedAt: new Date().toISOString() })
    .where(eq(customers.id, id))
    .returning();
  return row ?? null;
}

/** Soft archive/unarchive. Never deletes financial history. */
export async function setCustomerActive(id: number, isActive: boolean): Promise<Customer | null> {
  const [row] = await db
    .update(customers)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(eq(customers.id, id))
    .returning();
  if (!row) return null;
  // Deleting or restoring shifts the default names so the remaining
  // customers stay numbered 1..N (2nd becomes 1st, 3rd becomes 2nd, ...).
  await renumberDefaultCustomerNames();
  return row;
}

const DEFAULT_CUSTOMER_NAME = /^Customer\s+(\d+)$/;

/**
 * Renumbers default "Customer N" names so they stay dense and unique.
 *
 * Active customers take 1..N in id order, archived ones continue after them.
 * Called after create/archive/restore: deleting the 2nd customer shifts the
 * 3rd up to 2nd (and so on), a restored customer slides back into the active
 * sequence, and an archived row can never share a name with an active one.
 * Custom (renamed) customers are left untouched and consume no number.
 */
export async function renumberDefaultCustomerNames(): Promise<void> {
  const rows = await db
    .select({ id: customers.id, name: customers.name, isActive: customers.isActive })
    .from(customers);
  const ordered = [
    ...rows.filter((r) => r.isActive).sort((a, b) => a.id - b.id),
    ...rows.filter((r) => !r.isActive).sort((a, b) => a.id - b.id),
  ];
  const now = new Date().toISOString();
  let next = 1;
  for (const row of ordered) {
    if (!DEFAULT_CUSTOMER_NAME.test(row.name.trim())) continue;
    const desired = `Customer ${next}`;
    next += 1;
    if (row.name === desired) continue;
    await db
      .update(customers)
      .set({ name: desired, updatedAt: now })
      .where(eq(customers.id, row.id));
  }
}

/** Total customers ever created (active + archived) — used for default names. */
export async function countAllCustomers(): Promise<number> {
  const [row] = await db.select({ count: sql<number>`COUNT(*)` }).from(customers);
  return Number(row?.count) || 0;
}

/**
 * Next free "Customer N" name (N starts at 1).
 *
 * Scans existing names for the `Customer <n>` pattern and returns one past the
 * highest number found, so a deleted or renamed row can never hand out a name
 * that is already taken. A plain row count would drift as soon as a customer
 * is archived or the ledger is seeded out of order.
 */
export async function nextDefaultCustomerName(): Promise<string> {
  const rows = await db.select({ name: customers.name }).from(customers);
  let highest = 0;
  for (const { name } of rows) {
    const match = /^Customer\s+(\d+)$/.exec(name.trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > highest) highest = n;
    }
  }
  return `Customer ${highest + 1}`;
}

/**
 * Creates a customer under the next free "Customer N" name. Used when an entry
 * is saved without picking a customer, so the ledger never blocks on the name.
 * The list is renumbered afterwards so active customers always run 1..N.
 */
export async function createCustomerWithDefaultName(): Promise<Customer> {
  const created = await createCustomer({ name: await nextDefaultCustomerName() });
  await renumberDefaultCustomerNames();
  const fresh = await getCustomer(created.id);
  return fresh ?? created;
}

/** Total count of active customers (dashboard). */
export async function countActiveCustomers(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(customers)
    .where(eq(customers.isActive, true));
  return Number(row?.count) || 0;
}

/** Aggregate outstanding over ALL customers (dashboard). */
export async function totalOutstandingMinor(): Promise<number> {
  const [row] = await db
    .select({
      business: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)`,
    })
    .from(ledgerEntries);
  const [paidRow] = await db
    .select({ paid: sql<number>`COALESCE(SUM(${payments.amount}), 0)` })
    .from(payments);
  return (Number(row?.business) || 0) - (Number(paidRow?.paid) || 0);
}

/** Newest customers first (for pickers). */
export async function listCustomerOptions(includeArchived = false) {
  const conditions = includeArchived ? undefined : eq(customers.isActive, true);
  return db
    .select({ id: customers.id, name: customers.name, isActive: customers.isActive })
    .from(customers)
    .where(conditions)
    .orderBy(desc(customers.id));
}
