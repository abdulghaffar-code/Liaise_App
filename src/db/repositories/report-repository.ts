/**
 * Report repository — all aggregations run in SQL, never in JS loops
 * over full tables.
 *
 * Financial model (spec §10/§11):
 *  - Business = SUM(ledger totals) for the period.
 *  - Payments received are tracked SEPARATELY (they affect receivables,
 *    never reduce business/sales).
 *  - Net business result = business - expenses.
 *  - Customer outstanding = customer business - customer payments.
 */

import { and, desc, eq, gte, lt, lte, sql } from 'drizzle-orm';

import { db } from '../client';
import { customers, expenses, expenseCategories, ledgerEntries, payments } from '../schema';

export interface PeriodTotals {
  businessMinor: number;
  paymentsMinor: number;
  expensesMinor: number;
  /** business - expenses */
  netMinor: number;
  entryCount: number;
}

async function totalsForRange(fromDate: string, toDate: string): Promise<PeriodTotals> {
  const [businessRow] = await db
    .select({
      total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(ledgerEntries)
    .where(and(gte(ledgerEntries.entryDate, fromDate), lte(ledgerEntries.entryDate, toDate)));

  const [paidRow] = await db
    .select({ total: sql<number>`COALESCE(SUM(${payments.amount}), 0)` })
    .from(payments)
    .where(and(gte(payments.paymentDate, fromDate), lte(payments.paymentDate, toDate)));

  const [expenseRow] = await db
    .select({ total: sql<number>`COALESCE(SUM(${expenses.amount}), 0)` })
    .from(expenses)
    .where(and(gte(expenses.expenseDate, fromDate), lte(expenses.expenseDate, toDate)));

  const business = Number(businessRow?.total) || 0;
  const paid = Number(paidRow?.total) || 0;
  const spent = Number(expenseRow?.total) || 0;
  return {
    businessMinor: business,
    paymentsMinor: paid,
    expensesMinor: spent,
    netMinor: business - spent,
    entryCount: Number(businessRow?.count) || 0,
  };
}

/** Daily report for one ISO day. */
export function dailyTotals(isoDay: string): Promise<PeriodTotals> {
  return totalsForRange(isoDay, isoDay);
}

/** Monthly report for 'YYYY-MM'. */
export function monthlyTotals(month: string): Promise<PeriodTotals> {
  return totalsForRange(`${month}-01`, `${month}-31`);
}

/** Yearly report for a year number. */
export function yearlyTotals(year: number): Promise<PeriodTotals> {
  return totalsForRange(`${year}-01-01`, `${year}-12-31`);
}

/** Month-by-month breakdown of a year (business, expenses, net per month). */
export async function monthlyBreakdownForYear(year: number): Promise<
  { month: string; businessMinor: number; expensesMinor: number; netMinor: number; paymentsMinor: number }[]
> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  const businessRows = await db
    .select({
      month: sql<string>`SUBSTR(${ledgerEntries.entryDate}, 1, 7)`,
      total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)`,
    })
    .from(ledgerEntries)
    .where(and(gte(ledgerEntries.entryDate, from), lte(ledgerEntries.entryDate, to)))
    .groupBy(sql`SUBSTR(${ledgerEntries.entryDate}, 1, 7)`);

  const expenseRows = await db
    .select({
      month: sql<string>`SUBSTR(${expenses.expenseDate}, 1, 7)`,
      total: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
    })
    .from(expenses)
    .where(and(gte(expenses.expenseDate, from), lte(expenses.expenseDate, to)))
    .groupBy(sql`SUBSTR(${expenses.expenseDate}, 1, 7)`);

  const paymentRows = await db
    .select({
      month: sql<string>`SUBSTR(${payments.paymentDate}, 1, 7)`,
      total: sql<number>`COALESCE(SUM(${payments.amount}), 0)`,
    })
    .from(payments)
    .where(and(gte(payments.paymentDate, from), lte(payments.paymentDate, to)))
    .groupBy(sql`SUBSTR(${payments.paymentDate}, 1, 7)`);

  const result = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    const business = Number(businessRows.find((r) => r.month === month)?.total) || 0;
    const spent = Number(expenseRows.find((r) => r.month === month)?.total) || 0;
    const paid = Number(paymentRows.find((r) => r.month === month)?.total) || 0;
    return { month, businessMinor: business, expensesMinor: spent, paymentsMinor: paid, netMinor: business - spent };
  });
  return result;
}

/** Day-by-day breakdown of a month (spec §22 daily breakdown). */
export async function dailyBreakdownForMonth(month: string): Promise<
  { day: string; businessMinor: number; expensesMinor: number; netMinor: number }[]
> {
  const from = `${month}-01`;
  const to = `${month}-31`;

  const businessRows = await db
    .select({
      day: ledgerEntries.entryDate,
      total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)`,
    })
    .from(ledgerEntries)
    .where(and(gte(ledgerEntries.entryDate, from), lte(ledgerEntries.entryDate, to)))
    .groupBy(ledgerEntries.entryDate);

  const expenseRows = await db
    .select({
      day: expenses.expenseDate,
      total: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
    })
    .from(expenses)
    .where(and(gte(expenses.expenseDate, from), lte(expenses.expenseDate, to)))
    .groupBy(expenses.expenseDate);

  // Merge onto the set of days that actually have activity.
  const days = Array.from(
    new Set([...businessRows.map((r) => r.day), ...expenseRows.map((r) => r.day)]),
  ).sort();

  return days.map((day) => {
    const business = Number(businessRows.find((r) => r.day === day)?.total) || 0;
    const spent = Number(expenseRows.find((r) => r.day === day)?.total) || 0;
    return { day, businessMinor: business, expensesMinor: spent, netMinor: business - spent };
  });
}

/** Full customer report for a period (or all time). */
export async function customerTotals(
  customerId: number,
  fromDate?: string,
  toDate?: string,
): Promise<{
  businessMinor: number;
  paymentsMinor: number;
  openingMinor: number;
  outstandingMinor: number;
  entryCount: number;
}> {
  const ledgerCond = [eq(ledgerEntries.customerId, customerId)];
  const paymentCond = [eq(payments.customerId, customerId)];
  if (fromDate) {
    ledgerCond.push(gte(ledgerEntries.entryDate, fromDate));
    paymentCond.push(gte(payments.paymentDate, fromDate));
  }
  if (toDate) {
    ledgerCond.push(lte(ledgerEntries.entryDate, toDate));
    paymentCond.push(lte(payments.paymentDate, toDate));
  }

  const [businessRow] = await db
    .select({
      total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(ledgerEntries)
    .where(and(...ledgerCond));

  const [paidRow] = await db
    .select({ total: sql<number>`COALESCE(SUM(${payments.amount}), 0)` })
    .from(payments)
    .where(and(...paymentCond));

  const business = Number(businessRow?.total) || 0;
  const paid = Number(paidRow?.total) || 0;
  let openingMinor = 0;
  if (fromDate) {
    const [openingBusiness] = await db
      .select({ total: sql<number>`COALESCE(SUM(${ledgerEntries.totalAmount}), 0)` })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.customerId, customerId), lt(ledgerEntries.entryDate, fromDate)));
    const [openingPayments] = await db
      .select({ total: sql<number>`COALESCE(SUM(${payments.amount}), 0)` })
      .from(payments)
      .where(and(eq(payments.customerId, customerId), lt(payments.paymentDate, fromDate)));
    openingMinor = (Number(openingBusiness?.total) || 0) - (Number(openingPayments?.total) || 0);
  }
  return {
    businessMinor: business,
    paymentsMinor: paid,
    openingMinor,
    outstandingMinor: openingMinor + business - paid,
    entryCount: Number(businessRow?.count) || 0,
  };
}

export interface ActivityItem {
  type: 'entry' | 'payment' | 'expense';
  id: number;
  dateISO: string;
  /** Display title, e.g. customer name or expense title. */
  title: string;
  /** Secondary description. */
  subtitle: string | null;
  /** Signed amount in paisa: +business, +payment, -expense. */
  amountMinor: number;
}

/** Recent activity feed mixing entries, payments and expenses (dashboard). */
export async function recentActivity(limit = 15): Promise<ActivityItem[]> {
  const entryRows = await db
    .select({
      type: sql<'entry'>`'entry'`,
      id: ledgerEntries.id,
      dateISO: ledgerEntries.entryDate,
      title: customers.name,
      subtitle: sql<string | null>`'Business entry'`,
      amountMinor: ledgerEntries.totalAmount,
      createdAt: ledgerEntries.createdAt,
    })
    .from(ledgerEntries)
    .innerJoin(customers, eq(customers.id, ledgerEntries.customerId))
    .orderBy(desc(ledgerEntries.id))
    .limit(limit);

  const paymentRows = await db
    .select({
      type: sql<'payment'>`'payment'`,
      id: payments.id,
      dateISO: payments.paymentDate,
      title: customers.name,
      subtitle: sql<string | null>`'Payment received'`,
      amountMinor: payments.amount,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(customers, eq(customers.id, payments.customerId))
    .orderBy(desc(payments.id))
    .limit(limit);

  const expenseRows = await db
    .select({
      type: sql<'expense'>`'expense'`,
      id: expenses.id,
      dateISO: expenses.expenseDate,
      title: expenses.title,
      subtitle: expenseCategories.name,
      amountMinor: sql<number>`-${expenses.amount}`,
      createdAt: expenses.createdAt,
    })
    .from(expenses)
    .leftJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .orderBy(desc(expenses.id))
    .limit(limit);

  // Unified sort by insertion recency, then take the top slice.
  const all = [...entryRows, ...paymentRows, ...expenseRows]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id))
    .slice(0, limit);

  return all.map(({ type, id, dateISO, title, subtitle, amountMinor }) => ({
    type,
    id,
    dateISO,
    title,
    subtitle: subtitle ?? null,
    amountMinor: Number(amountMinor) || 0,
  }));
}
