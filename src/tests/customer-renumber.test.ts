import type { SQLiteDatabase } from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';

import { customers } from '../db/schema';
import { db } from '../db/client';
import {
  createCustomer,
  createCustomerWithDefaultName,
  setCustomerActive,
} from '../db/repositories/customer-repository';

/**
 * The customer repository needs a real SQLite database behind the Expo async
 * API, so the module singleton in `db/client` is replaced with an in-memory
 * database that is migrated once for this whole file.
 */
vi.mock('../db/client', async () => {
  const { readFileSync } = await import('node:fs');
  const { DatabaseSync } = await import('node:sqlite');
  const { createDatabase } = await import('../db/async-database');
  const { migrateDatabase } = await import('../db/migrate');
  const journal = (await import('../db/drizzle/meta/_journal.json')).default;

  const raw = new DatabaseSync(':memory:');
  const sqlite = {
    execAsync: async (sql: string) => {
      raw.exec(sql);
    },
    getFirstAsync: async (sql: string) => raw.prepare(sql).get() ?? null,
    runAsync: async (sql: string, ...params: (string | number | null)[]) =>
      raw.prepare(sql).run(...params),
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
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

  await migrateDatabase(sqlite, {
    journal,
    migrations: {
      m0000: readFileSync(new URL('../db/drizzle/0000_init.sql', import.meta.url), 'utf8'),
    },
  });
  return { db: createDatabase(sqlite) };
});

// The in-memory database lives for the whole file (the mock factory runs
// once), so it is wiped between tests instead of being closed.
beforeEach(async () => {
  await db.delete(customers);
});

/** Active customer names in id order. */
async function activeNames(): Promise<string[]> {
  const rows = await db
    .select({ name: customers.name })
    .from(customers)
    .where(eq(customers.isActive, true));
  return rows.map((r) => r.name);
}

/** Archived customer names in id order. */
async function archivedNames(): Promise<string[]> {
  const rows = await db
    .select({ name: customers.name })
    .from(customers)
    .where(eq(customers.isActive, false));
  return rows.map((r) => r.name);
}

describe('default customer renumbering', () => {
  it('shifts the remaining customers up when one is deleted', async () => {
    const first = await createCustomer({ name: 'Customer 1' });
    const second = await createCustomer({ name: 'Customer 2' });
    const third = await createCustomer({ name: 'Customer 3' });

    await setCustomerActive(second.id, false);

    // 2nd deleted → active 3rd becomes 2nd; archived row moves above them
    // so it can never share a name with an active customer.
    expect(await activeNames()).toEqual(['Customer 1', 'Customer 2']);
    expect(await archivedNames()).toEqual(['Customer 3']);

    // Row ids are untouched — only the display names shifted.
    const names = await db
      .select({ id: customers.id, name: customers.name })
      .from(customers);
    expect(names).toEqual(
      expect.arrayContaining([
        { id: first.id, name: 'Customer 1' },
        { id: second.id, name: 'Customer 3' },
        { id: third.id, name: 'Customer 2' },
      ]),
    );
  });

  it('renumbers the active sequence when a customer is restored', async () => {
    const first = await createCustomer({ name: 'Customer 1' });
    const second = await createCustomer({ name: 'Customer 2' });
    const third = await createCustomer({ name: 'Customer 3' });

    await setCustomerActive(second.id, false);
    await setCustomerActive(second.id, true);

    expect(await activeNames()).toEqual(['Customer 1', 'Customer 2', 'Customer 3']);
    expect(await archivedNames()).toEqual([]);
    expect(await db.select().from(customers).where(eq(customers.id, third.id))).toMatchObject([
      { name: 'Customer 3' },
    ]);
    expect(await db.select().from(customers).where(eq(customers.id, first.id))).toMatchObject([
      { name: 'Customer 1' },
    ]);
  });

  it('leaves custom names alone and reuses the freed number for new customers', async () => {
    await createCustomer({ name: 'Customer 1' });
    const second = await createCustomer({ name: 'Customer 2' });
    await createCustomer({ name: 'Customer 3' });
    await createCustomer({ name: 'Ahmed' });

    await setCustomerActive(second.id, false);
    const fresh = await createCustomerWithDefaultName();

    // Active list runs 1..N densely: the new customer takes the freed slot,
    // the archived row keeps a number above every active one.
    expect(await activeNames()).toEqual(['Customer 1', 'Customer 2', 'Ahmed', 'Customer 3']);
    expect(fresh.name).toBe('Customer 3');
    expect(await archivedNames()).toEqual(['Customer 4']);
  });

  it('keeps custom-named customers out of the numbering', async () => {
    await createCustomer({ name: 'Ahmed' });
    const fresh = await createCustomerWithDefaultName();
    expect(fresh.name).toBe('Customer 1');
    expect(await activeNames()).toEqual(['Ahmed', 'Customer 1']);
  });
});
