import type { SQLiteDatabase } from 'expo-sqlite';

type MigrationBundle = {
  journal: { entries: { idx: number; when: number; tag: string }[] };
  migrations: Record<string, string>;
};

/** Preserve Drizzle's migration journal while executing only asynchronous SQL. */
export async function migrateDatabase(sqlite: SQLiteDatabase, bundle: MigrationBundle) {
  await sqlite.withTransactionAsync(async () => {
    await sqlite.execAsync(`CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      id INTEGER PRIMARY KEY, hash text NOT NULL, created_at numeric
    )`);
    const latest = await sqlite.getFirstAsync<{ created_at: number }>(
      'SELECT created_at FROM "__drizzle_migrations" ORDER BY created_at DESC LIMIT 1',
    );
    for (const entry of bundle.journal.entries) {
      if (latest && Number(latest.created_at) >= entry.when) continue;
      const source = bundle.migrations[`m${String(entry.idx).padStart(4, '0')}`];
      if (!source) throw new Error(`Missing migration: ${entry.tag}`);
      for (const statement of source.split('--> statement-breakpoint')) {
        if (statement.trim()) await sqlite.execAsync(statement);
      }
      await sqlite.runAsync(
        'INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)',
        '', entry.when,
      );
    }
  });
}
