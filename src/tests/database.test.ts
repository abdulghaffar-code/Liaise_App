import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  exec: vi.fn(),
  migrate: vi.fn(),
  seed: vi.fn(),
}));
vi.mock('expo-sqlite', () => ({ openDatabaseAsync: mocks.open }));
vi.mock('../db/async-database', () => ({
  createDatabase: () => ({ insert: () => ({ values: () => ({ onConflictDoNothing: mocks.seed }) }) }),
}));
vi.mock('../db/migrate', () => ({ migrateDatabase: mocks.migrate }));
vi.mock('../db/drizzle/migrations', () => ({ default: {} }));
vi.mock('../db/schema', () => ({ expenseCategories: {} }));

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.open.mockResolvedValue({ execAsync: mocks.exec });
  mocks.exec.mockResolvedValue(undefined);
  mocks.migrate.mockResolvedValue(undefined);
  mocks.seed.mockResolvedValue(undefined);
});

describe('database initialization', () => {
  it('shares initialization across concurrent loaders', async () => {
    const { ensureDatabaseReady } = await import('../db/client');
    const first = ensureDatabaseReady();
    expect(ensureDatabaseReady()).toBe(first);
    await first;
    await ensureDatabaseReady();
    expect(mocks.open).toHaveBeenCalledTimes(1);
    expect(mocks.migrate).toHaveBeenCalledTimes(1);
    expect(mocks.seed).toHaveBeenCalledTimes(1);
    expect(mocks.exec).toHaveBeenCalledWith(expect.stringContaining('PRAGMA foreign_keys = ON'));
  });

  it('surfaces open failures and retries instead of reporting false success', async () => {
    mocks.open.mockRejectedValueOnce(new Error('storage unavailable'));
    const { ensureDatabaseReady } = await import('../db/client');
    await expect(ensureDatabaseReady()).rejects.toThrow('storage unavailable');
    expect(mocks.seed).not.toHaveBeenCalled();
    await expect(ensureDatabaseReady()).resolves.toBeUndefined();
    expect(mocks.open).toHaveBeenCalledTimes(2);
  });

  it('retries failed migrations on the same connection', async () => {
    mocks.migrate.mockRejectedValueOnce(new Error('migration failed'));
    const { ensureDatabaseReady } = await import('../db/client');
    await expect(ensureDatabaseReady()).rejects.toThrow('migration failed');
    expect(mocks.seed).not.toHaveBeenCalled();
    await ensureDatabaseReady();
    expect(mocks.open).toHaveBeenCalledTimes(1);
    expect(mocks.migrate).toHaveBeenCalledTimes(2);
    expect(mocks.seed).toHaveBeenCalledTimes(1);
  });
});
