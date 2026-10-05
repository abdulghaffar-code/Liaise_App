import { drizzle } from 'drizzle-orm/sqlite-proxy';
import type { SQLiteDatabase } from 'expo-sqlite';

/** Keep queries off the browser's synchronous worker bridge. */
export function createDatabase(sqlite: SQLiteDatabase) {
  return drizzle(async (query, params, method) => {
    const statement = await sqlite.prepareAsync(query);
    try {
      if (method === 'run') {
        const result = await statement.executeAsync(params);
        return { rows: [], changes: result.changes, lastInsertRowId: result.lastInsertRowId };
      }
      const result = await statement.executeForRawResultAsync(params);
      const rows = await result.getAllAsync();
      return { rows: method === 'get' ? rows[0] : rows };
    } finally {
      await statement.finalizeAsync();
    }
  });
}
