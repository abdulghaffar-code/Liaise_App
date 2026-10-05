/**
 * Database client — single Drizzle instance over expo-sqlite.
 *
 * - WAL mode for performance + durability.
 * - Foreign keys ON (protects financial history from orphaned rows).
 * - Migrations applied asynchronously with the existing Drizzle journal.
 * - Default expense categories seeded exactly once (idempotent).
 */

import { createDatabase } from './async-database';
import { migrateDatabase } from './migrate';
import * as SQLite from 'expo-sqlite';

import migrations from './drizzle/migrations';
import { expenseCategories } from './schema';
import { resetUserData } from './reset';
import { notifyDataChanged } from '@/stores/data-store';

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Shop',
  'Salary',
  'Transport',
  'Electricity / Bills',
  'Purchase',
  'Food',
  'Maintenance',
  'Other',
] as const;

// Initialized before data loaders run; preserve Drizzle's inferred row types.
export let db: ReturnType<typeof createDatabase>;
let sqlite: SQLite.SQLiteDatabase | undefined;

let migratePromise: Promise<void> | null = null;

/** Apply migrations + seed defaults exactly once per app session. */
export function ensureDatabaseReady(): Promise<void> {
  if (!migratePromise) {
    migratePromise = (async () => {
      if (!sqlite) {
        sqlite = await SQLite.openDatabaseAsync('shopledger.db');
        db = createDatabase(sqlite);
      }
      await sqlite.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrateDatabase(sqlite, migrations);
      await seedDefaultCategories();
    })().catch((error) => {
      // Allow a later retry if migration failed (e.g. transient error).
      migratePromise = null;
      const messages: string[] = [];
      const seen = new Set<unknown>();
      let cause: unknown = error;
      while (cause instanceof Error && !seen.has(cause)) {
        seen.add(cause);
        messages.push(cause.message);
        cause = cause.cause;
      }
      throw new Error(messages.join('\nCaused by: ') || String(error), { cause: error });
    });
  }
  return migratePromise;
}

async function seedDefaultCategories(): Promise<void> {
  // Insert-only-if-missing keeps this idempotent across launches.
  await db
    .insert(expenseCategories)
    .values(
      DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ name, isDefault: true })),
    )
    .onConflictDoNothing();
}

export async function deleteAllUserData(): Promise<void> {
  await ensureDatabaseReady();
  if (!sqlite) throw new Error('Database is not ready');
  await resetUserData(sqlite);
  notifyDataChanged();
}
