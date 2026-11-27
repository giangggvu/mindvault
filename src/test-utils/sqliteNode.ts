/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';

import type { Db } from '@/db/database';

type Param = string | number | null;

function flatten(params: unknown[]): Param[] {
  const first = params[0];
  return (Array.isArray(first) ? first : params) as Param[];
}

/**
 * A real SQLite database (Node's built-in node:sqlite) behind the same
 * async interface expo-sqlite exposes, so repository SQL is tested for real.
 */
export function createTestDb(): Db {
  const db = new DatabaseSync(':memory:');
  const fake = {
    async execAsync(sql: string) {
      db.exec(sql.replace(/PRAGMA journal_mode = WAL;/i, ''));
    },
    async runAsync(sql: string, ...params: unknown[]) {
      const r = db.prepare(sql).run(...flatten(params));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getAllAsync(sql: string, ...params: unknown[]) {
      return db.prepare(sql).all(...flatten(params));
    },
    async getFirstAsync(sql: string, ...params: unknown[]) {
      return db.prepare(sql).get(...flatten(params)) ?? null;
    },
    async withTransactionAsync(task: () => Promise<void>) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return fake as unknown as Db;
}
