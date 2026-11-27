import type { DayKey } from '@/domain/dates';
import { type Emotion, isEmotion } from '@/domain/emotions';
import type { Entry, NewEntry } from '@/domain/types';

import type { Db } from './database';

interface EntryRow {
  id: number;
  created_at: string;
  day: string;
  text: string;
  predicted: string | null;
  confidence: number | null;
  emotion: string;
}

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    createdAt: row.created_at,
    day: row.day,
    text: row.text,
    predicted: isEmotion(row.predicted) ? row.predicted : null,
    confidence: row.confidence,
    emotion: isEmotion(row.emotion) ? row.emotion : 'other',
  };
}

export async function addEntry(db: Db, entry: NewEntry): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO entries (created_at, day, text, predicted, confidence, emotion) VALUES (?, ?, ?, ?, ?, ?)',
    entry.createdAt,
    entry.day,
    entry.text,
    entry.predicted,
    entry.confidence,
    entry.emotion,
  );
  return result.lastInsertRowId;
}

export async function updateEmotion(db: Db, id: number, emotion: Emotion): Promise<void> {
  await db.runAsync('UPDATE entries SET emotion = ? WHERE id = ?', emotion, id);
}

export async function deleteEntry(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM entries WHERE id = ?', id);
}

/** Newest first. Optional emotion filter and inclusive day range. */
export async function listEntries(
  db: Db,
  filter: { emotion?: Emotion | null; from?: DayKey; to?: DayKey } = {},
): Promise<Entry[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.emotion) {
    where.push('emotion = ?');
    params.push(filter.emotion);
  }
  if (filter.from) {
    where.push('day >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    where.push('day <= ?');
    params.push(filter.to);
  }
  const sql =
    'SELECT * FROM entries' +
    (where.length ? ` WHERE ${where.join(' AND ')}` : '') +
    ' ORDER BY created_at DESC, id DESC';
  const rows = await db.getAllAsync<EntryRow>(sql, params);
  return rows.map(toEntry);
}

export async function listDays(db: Db): Promise<DayKey[]> {
  const rows = await db.getAllAsync<{ day: string }>('SELECT DISTINCT day FROM entries');
  return rows.map((r) => r.day);
}

export async function deleteAllData(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM entries');
    await db.runAsync('DELETE FROM settings');
  });
}
