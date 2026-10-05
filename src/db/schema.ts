/**
 * Database schema — Shop Ledger (Drizzle ORM / SQLite)
 *
 * CONVENTIONS (critical for financial correctness):
 *  - Money is stored as INTEGER minor units (paisa). Rs 1250.50 => 125050.
 *    Never store money as REAL/floating point.
 *  - Dates are stored as ISO day strings 'YYYY-MM-DD' (local calendar days,
 *    no timezone drift). They compare correctly with lexicographic
 *    string comparison in SQLite, and all range math lives in src/utils/dates.ts.
 *  - Deletes of customers are SOFT (is_active flag). Historical financial
 *    rows are never cascade-deleted.
 *  - Foreign keys are ON — enforced by PRAGMA in src/db/client.ts.
 */

import { relations } from 'drizzle-orm';
import {
  index,
  int,
  integer,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

/* ------------------------------------------------------------------ */
/* customers                                                           */
/* ------------------------------------------------------------------ */

export const customers = sqliteTable(
  'customers',
  {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    phone: text(),
    address: text(),
    notes: text(),
    /** Soft archive flag — archived customers are hidden but history remains. */
    isActive: integer({ mode: 'boolean' }).notNull().default(true),
    createdAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index('idx_customers_name').on(t.name)],
);

/* ------------------------------------------------------------------ */
/* ledger_entries — business done with a customer (rate × quantity)     */
/* ------------------------------------------------------------------ */

export const ledgerEntries = sqliteTable(
  'ledger_entries',
  {
    id: int().primaryKey({ autoIncrement: true }),
    customerId: int()
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    /** ISO day 'YYYY-MM-DD' */
    entryDate: text().notNull(),
    /** integer minor units (paisa) */
    rate: int().notNull(),
    /** quantity × 100 (2dp fixed point) to avoid float storage */
    quantity: int().notNull(),
    /** integer minor units — authoritative value, computed in service layer */
    totalAmount: int().notNull(),
    notes: text(),
    createdAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index('idx_ledger_customer').on(t.customerId),
    index('idx_ledger_date').on(t.entryDate),
    index('idx_ledger_customer_date').on(t.customerId, t.entryDate),
  ],
);

/* ------------------------------------------------------------------ */
/* payments — money received from a customer                           */
/* ------------------------------------------------------------------ */

export const payments = sqliteTable(
  'payments',
  {
    id: int().primaryKey({ autoIncrement: true }),
    customerId: int()
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    /** ISO day 'YYYY-MM-DD' */
    paymentDate: text().notNull(),
    /** integer minor units */
    amount: int().notNull(),
    notes: text(),
    createdAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index('idx_payments_customer').on(t.customerId),
    index('idx_payments_date').on(t.paymentDate),
  ],
);

/* ------------------------------------------------------------------ */
/* expense_categories                                                  */
/* ------------------------------------------------------------------ */

export const expenseCategories = sqliteTable('expense_categories', {
  id: int().primaryKey({ autoIncrement: true }),
  name: text().notNull().unique(),
  isDefault: integer({ mode: 'boolean' }).notNull().default(false),
  createdAt: text()
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const expenses = sqliteTable(
  'expenses',
  {
    id: int().primaryKey({ autoIncrement: true }),
    categoryId: int().references(() => expenseCategories.id, {
      onDelete: 'set null',
    }),
    title: text().notNull(),
    /** integer minor units */
    amount: int().notNull(),
    /** ISO day 'YYYY-MM-DD' */
    expenseDate: text().notNull(),
    notes: text(),
    createdAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text()
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index('idx_expenses_date').on(t.expenseDate),
    index('idx_expenses_category').on(t.categoryId),
  ],
);

/* ------------------------------------------------------------------ */
/* relations                                                           */
/* ------------------------------------------------------------------ */

export const customersRelations = relations(customers, ({ many }) => ({
  ledgerEntries: many(ledgerEntries),
  payments: many(payments),
}));

export const ledgerEntriesRelations = relations(ledgerEntries, ({ one }) => ({
  customer: one(customers, {
    fields: [ledgerEntries.customerId],
    references: [customers.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  customer: one(customers, {
    fields: [payments.customerId],
    references: [customers.id],
  }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  category: one(expenseCategories, {
    fields: [expenses.categoryId],
    references: [expenseCategories.id],
  }),
}));

/* ------------------------------------------------------------------ */
/* inferred types                                                      */
/* ------------------------------------------------------------------ */

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
export type NewLedgerEntry = typeof ledgerEntries.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type ExpenseCategory = typeof expenseCategories.$inferSelect;
export type NewExpenseCategory = typeof expenseCategories.$inferInsert;
export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
