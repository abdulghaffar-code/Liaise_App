import type { SQLiteDatabase } from 'expo-sqlite';

/** Delete user records atomically, preserving schema and built-in categories. */
export async function resetUserData(sqlite: SQLiteDatabase): Promise<void> {
  await sqlite.withTransactionAsync(async () => {
    await sqlite.execAsync(`
      DELETE FROM payments;
      DELETE FROM ledger_entries;
      DELETE FROM expenses;
      DELETE FROM customers;
      DELETE FROM expense_categories WHERE isDefault = 0;
    `);
  });
}
