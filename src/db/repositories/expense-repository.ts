/**
 * Expense + category repository.
 */

import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';

import { db } from '../client';
import { expenseCategories, expenses } from '../schema';
import type { Expense, ExpenseCategory } from '../schema';

export interface ExpenseWithCategory extends Expense {
  categoryName: string | null;
}

export async function createExpense(values: {
  categoryId: number | null;
  title: string;
  amount: number;
  expenseDate: string;
  notes?: string;
}): Promise<Expense> {
  const now = new Date().toISOString();
  const [row] = await db
    .insert(expenses)
    .values({ ...values, createdAt: now, updatedAt: now })
    .returning();
  return row;
}

export async function updateExpense(
  id: number,
  values: {
    categoryId?: number | null;
    title?: string;
    amount?: number;
    expenseDate?: string;
    notes?: string | null;
  },
): Promise<Expense | null> {
  const [row] = await db
    .update(expenses)
    .set({ ...values, updatedAt: new Date().toISOString() })
    .where(eq(expenses.id, id))
    .returning();
  return row ?? null;
}

export async function deleteExpense(id: number): Promise<boolean> {
  const result = await db.delete(expenses).where(eq(expenses.id, id));
  return (result as unknown as { changes?: number }).changes !== 0;
}

export async function getExpense(id: number): Promise<ExpenseWithCategory | null> {
  const [row] = await db
    .select({ expense: expenses, categoryName: expenseCategories.name })
    .from(expenses)
    .leftJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .where(eq(expenses.id, id))
    .limit(1);
  return row ? { ...row.expense, categoryName: row.categoryName } : null;
}

export async function listExpenses(options?: {
  fromDate?: string;
  toDate?: string;
  categoryId?: number;
  limit?: number;
}): Promise<ExpenseWithCategory[]> {
  const { fromDate, toDate, categoryId, limit = 500 } = options ?? {};
  const conditions = [];
  if (fromDate) conditions.push(gte(expenses.expenseDate, fromDate));
  if (toDate) conditions.push(lte(expenses.expenseDate, toDate));
  if (categoryId !== undefined) conditions.push(eq(expenses.categoryId, categoryId));

  const rows = await db
    .select({ expense: expenses, categoryName: expenseCategories.name })
    .from(expenses)
    .leftJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(expenses.expenseDate), desc(expenses.id))
    .limit(limit);

  return rows.map((r) => ({ ...r.expense, categoryName: r.categoryName }));
}

export async function sumExpenses(
  fromDate: string,
  toDate: string,
  categoryId?: number,
): Promise<number> {
  const conditions = [gte(expenses.expenseDate, fromDate), lte(expenses.expenseDate, toDate)];
  if (categoryId !== undefined) conditions.push(eq(expenses.categoryId, categoryId));
  const [row] = await db
    .select({ total: sql<number>`COALESCE(SUM(${expenses.amount}), 0)` })
    .from(expenses)
    .where(and(...conditions));
  return Number(row?.total) || 0;
}

/** Category-level totals for a range (expense report breakdown). */
export async function expenseTotalsByCategory(
  fromDate: string,
  toDate: string,
): Promise<{ categoryId: number | null; categoryName: string | null; totalMinor: number; count: number }[]> {
  const rows = await db
    .select({
      categoryId: expenses.categoryId,
      categoryName: expenseCategories.name,
      totalMinor: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(expenses)
    .leftJoin(expenseCategories, eq(expenseCategories.id, expenses.categoryId))
    .where(and(gte(expenses.expenseDate, fromDate), lte(expenses.expenseDate, toDate)))
    .groupBy(expenses.categoryId, expenseCategories.name)
    .orderBy(desc(sql`SUM(${expenses.amount})`));
  return rows.map((r) => ({
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    totalMinor: Number(r.totalMinor) || 0,
    count: Number(r.count) || 0,
  }));
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export async function listCategories(): Promise<ExpenseCategory[]> {
  return db.select().from(expenseCategories).orderBy(asc(expenseCategories.name));
}

export async function createCategory(name: string): Promise<ExpenseCategory> {
  const [row] = await db
    .insert(expenseCategories)
    .values({ name, isDefault: false })
    .onConflictDoNothing()
    .returning();
  if (row) return row;
  const [existing] = await db
    .select()
    .from(expenseCategories)
    .where(eq(expenseCategories.name, name))
    .limit(1);
  return existing;
}

/**
 * Delete a custom category only when no expense references it.
 * Default categories cannot be deleted. Historical records stay intact.
 */
export async function deleteCategoryIfUnused(id: number): Promise<'deleted' | 'in_use' | 'is_default' | 'not_found'> {
  const [category] = await db
    .select()
    .from(expenseCategories)
    .where(eq(expenseCategories.id, id))
    .limit(1);
  if (!category) return 'not_found';
  if (category.isDefault) return 'is_default';

  const [ref] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(expenses)
    .where(eq(expenses.categoryId, id));
  if ((Number(ref?.count) || 0) > 0) return 'in_use';

  await db.delete(expenseCategories).where(eq(expenseCategories.id, id));
  return 'deleted';
}
