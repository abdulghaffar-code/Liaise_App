import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase } from '../db/async-database';
import { migrateDatabase } from '../db/migrate';
import { resetUserData } from '../db/reset';
import { customers } from '../db/schema';
import journal from '../db/drizzle/meta/_journal.json';
import { customerTotals } from '../db/repositories/report-repository';

const repository = vi.hoisted(() => ({ db: undefined as ReturnType<typeof createDatabase> | undefined }));
vi.mock('../db/client', () => ({ get db() { return repository.db; } }));

const handles: DatabaseSync[] = [];
afterEach(() => handles.splice(0).forEach((db) => db.close()));
function database() {
  const raw = new DatabaseSync(':memory:');
  handles.push(raw);
  // Real SQLite behind only the asynchronous Expo methods: sync calls cannot pass.
  const sqlite = {
    execAsync: async (sql: string) => { raw.exec(sql); },
    getFirstAsync: async (sql: string) => raw.prepare(sql).get() ?? null,
    runAsync: async (sql: string, ...params: (string | number)[]) => raw.prepare(sql).run(...params),
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try { await task(); raw.exec('COMMIT'); }
      catch (error) { raw.exec('ROLLBACK'); throw error; }
    },
    prepareAsync: async (sql: string) => {
      const stmt = raw.prepare(sql);
      return {
        executeAsync: async (params: (string | number | null)[]) => stmt.run(...params),
        executeForRawResultAsync: async (params: (string | number | null)[]) => {
          stmt.setReturnArrays(true);
          return { getAllAsync: async () => stmt.all(...params) };
        },
        finalizeAsync: async () => {},
      };
    },
  } as unknown as SQLiteDatabase;
  return { raw, sqlite };
}
const bundle = {
  journal,
  migrations: { m0000: readFileSync(new URL('../db/drizzle/0000_init.sql', import.meta.url), 'utf8') },
};

describe('async SQLite migrations and queries', () => {
  it('carries unpaid business and credit into the selected report period', async () => {
    const { sqlite, raw } = database();
    await migrateDatabase(sqlite, bundle);
    repository.db = createDatabase(sqlite);
    raw.exec(`
      INSERT INTO customers (id, name, createdAt, updatedAt) VALUES (1, 'Test', '', ''), (2, 'Other', '', '');
      INSERT INTO ledger_entries (customerId, entryDate, rate, quantity, totalAmount, createdAt, updatedAt)
      VALUES (1, '2026-09-30', 100000, 100, 100000, '', ''), (2, '2026-09-30', 50000, 100, 50000, '', '');
      INSERT INTO payments (customerId, paymentDate, amount, createdAt, updatedAt)
      VALUES (1, '2026-10-01', 30000, '', ''), (1, '2026-11-01', 80000, '', '');
    `);
    expect(await customerTotals(1, '2026-10-01', '2026-10-31')).toMatchObject({
      businessMinor: 0, paymentsMinor: 30000, openingMinor: 100000, outstandingMinor: 70000, entryCount: 0,
    });
    expect(await customerTotals(1, '2026-11-01', '2026-11-30')).toMatchObject({
      openingMinor: 70000, outstandingMinor: -10000,
    });
    expect(await customerTotals(1)).toMatchObject({ openingMinor: 0, outstandingMinor: -10000 });
  });

  it('clears related records atomically and keeps defaults and migrations', async () => {
    const { sqlite, raw } = database();
    await migrateDatabase(sqlite, bundle);
    raw.exec(`
      PRAGMA foreign_keys = ON;
      INSERT INTO customers (id, name, createdAt, updatedAt) VALUES (1, 'Test', '', '');
      INSERT INTO ledger_entries (customerId, entryDate, rate, quantity, totalAmount, createdAt, updatedAt) VALUES (1, '2026-10-03', 100, 1, 100, '', '');
      INSERT INTO payments (customerId, paymentDate, amount, createdAt, updatedAt) VALUES (1, '2026-10-03', 100, '', '');
      INSERT INTO expense_categories (id, name, isDefault, createdAt) VALUES (1, 'Shop', 1, ''), (2, 'Custom', 0, '');
      INSERT INTO expenses (categoryId, title, amount, expenseDate, createdAt, updatedAt) VALUES (2, 'Test', 10, '2026-10-03', '', '');
      CREATE TRIGGER block_reset BEFORE DELETE ON customers BEGIN SELECT RAISE(ABORT, 'test failure'); END;
    `);
    await expect(resetUserData(sqlite)).rejects.toThrow();
    for (const table of ['customers', 'ledger_entries', 'payments', 'expenses']) {
      expect(raw.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count).toBe(1);
    }
    raw.exec('DROP TRIGGER block_reset');
    await resetUserData(sqlite);
    for (const table of ['customers', 'ledger_entries', 'payments', 'expenses']) {
      expect(raw.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count).toBe(0);
    }
    expect(raw.prepare('SELECT name FROM expense_categories').all()).toEqual([{ name: 'Shop' }]);
    expect(raw.prepare('SELECT COUNT(*) AS count FROM __drizzle_migrations').get()?.count).toBe(1);
    await expect(resetUserData(sqlite)).resolves.toBeUndefined();
  });

  it('migrates a new database and preserves data on the next startup', async () => {
    const { sqlite, raw } = database();
    await migrateDatabase(sqlite, bundle);
    const db = createDatabase(sqlite);
    const [row] = await db.insert(customers).values({ name: 'Migration test' }).returning();
    expect(row.name).toBe('Migration test');
    await migrateDatabase(sqlite, bundle);
    expect(await db.select().from(customers).where(eq(customers.id, row.id)).get()).toMatchObject({ name: 'Migration test' });
    expect(raw.prepare('SELECT COUNT(*) AS count FROM __drizzle_migrations').get()?.count).toBe(1);
    const deleted = await db.delete(customers).where(eq(customers.id, row.id));
    expect(deleted).toMatchObject({ changes: 1 });
    expect(await db.select().from(customers)).toEqual([]);
  });

  it('accepts the existing Drizzle journal table without resetting records', async () => {
    const { sqlite, raw } = database();
    raw.exec('CREATE TABLE __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)');
    await migrateDatabase(sqlite, bundle);
    await migrateDatabase(sqlite, bundle);
    expect(raw.prepare('SELECT COUNT(*) AS count FROM __drizzle_migrations').get()?.count).toBe(1);
  });

  it('rolls back failed migrations and permits a safe retry', async () => {
    const { sqlite, raw } = database();
    const broken = { journal, migrations: { m0000: 'CREATE TABLE partial (id INTEGER); --> statement-breakpoint INVALID SQL' } };
    await expect(migrateDatabase(sqlite, broken)).rejects.toThrow();
    expect(raw.prepare("SELECT name FROM sqlite_master WHERE name='partial'").get()).toBeUndefined();
    await expect(migrateDatabase(sqlite, bundle)).resolves.toBeUndefined();
  });
});
