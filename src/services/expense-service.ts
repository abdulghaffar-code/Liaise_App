/**
 * Expense service.
 */

import {
  createExpense,
  deleteExpense,
  updateExpense,
} from '@/db/repositories/expense-repository';

export interface SaveExpenseInput {
  title: string;
  amountMinor: number;
  categoryId: number | null;
  date: string;
  notes?: string;
}

export async function saveNewExpense(input: SaveExpenseInput) {
  return createExpense({
    title: input.title,
    amount: input.amountMinor,
    categoryId: input.categoryId,
    expenseDate: input.date,
    notes: input.notes,
  });
}

export async function saveEditedExpense(id: number, input: SaveExpenseInput) {
  const updated = await updateExpense(id, {
    title: input.title,
    amount: input.amountMinor,
    categoryId: input.categoryId,
    expenseDate: input.date,
    notes: input.notes ?? null,
  });
  if (!updated) throw new Error('Expense not found');
  return updated;
}

export async function removeExpense(id: number) {
  return deleteExpense(id);
}
