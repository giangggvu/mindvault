import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'mindvault.db';

/**
 * The subset of expo-sqlite's async API the repositories use. Keeping it
 * narrow lets tests pass a fake database.
 */
export type Db = Pick<
  SQLiteDatabase,
  'execAsync' | 'runAsync' | 'getAllAsync' | 'getFirstAsync' | 'withTransactionAsync'
>;

const DATABASE_VERSION = 1;

/** Passed to <SQLiteProvider onInit>. Runs schema migrations once per version. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS entries (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at  TEXT    NOT NULL,
        day         TEXT    NOT NULL,
        text        TEXT    NOT NULL,
        predicted   TEXT,
        confidence  REAL,
        emotion     TEXT    NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_entries_day ON entries(day);
      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
