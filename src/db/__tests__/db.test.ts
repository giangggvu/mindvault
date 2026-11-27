/**
 * @jest-environment node
 */
import type { Emotion } from '@/domain/emotions';

import { type Db, migrate } from '../database';
import {
  addEntry,
  deleteAllData,
  deleteEntry,
  listDays,
  listEntries,
  updateEmotion,
} from '../entries';
import { buildExport } from '../exportJson';
import { refreshProgress } from '../progress';
import { getSettings, setSetting } from '../settings';
import { createTestDb } from '@/test-utils/sqliteNode';

let db: Db;

const entry = (day: string, emotion: Emotion, text = 'một dòng') => ({
  createdAt: `${day}T08:00:00.000Z`,
  day,
  text,
  predicted: emotion,
  confidence: 0.8,
  emotion,
});

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

test('migration is idempotent', async () => {
  await migrate(db);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  expect(row?.user_version).toBe(1);
});

test('add, list (newest first), filter, update, delete', async () => {
  const a = await addEntry(db, entry('2026-11-25', 'enjoyment', 'vui'));
  await addEntry(db, entry('2026-11-26', 'sadness', 'buồn'));

  expect((await listEntries(db)).map((e) => e.text)).toEqual(['buồn', 'vui']);
  expect(await listEntries(db, { emotion: 'sadness' })).toHaveLength(1);
  expect(await listEntries(db, { from: '2026-11-26', to: '2026-11-30' })).toHaveLength(1);

  await updateEmotion(db, a, 'surprise');
  const updated = (await listEntries(db, { emotion: 'surprise' }))[0];
  expect(updated?.predicted).toBe('enjoyment'); // the model's guess is kept
  expect(updated?.emotion).toBe('surprise');

  await deleteEntry(db, a);
  expect(await listDays(db)).toEqual(['2026-11-26']);
});

test('settings round-trip and delete-all wipes everything', async () => {
  await setSetting(db, 'lockEnabled', true);
  await setSetting(db, 'lockEnabled', true); // upsert
  expect((await getSettings(db)).lockEnabled).toBe(true);
  await addEntry(db, entry('2026-11-26', 'fear'));

  await deleteAllData(db);
  expect(await listEntries(db)).toEqual([]);
  expect(await getSettings(db)).toEqual({ lockEnabled: false, earnedBadges: [] });
});

test('progress: streak and badges are celebrated only once', async () => {
  for (const day of ['2026-11-25', '2026-11-26', '2026-11-27']) {
    await addEntry(db, entry(day, 'enjoyment'));
  }
  const first = await refreshProgress(db, '2026-11-27');
  expect(first.streak.current).toBe(3);
  expect(first.justEarned.map((b) => b.id)).toEqual(['first-entry', 'streak-3']);

  const again = await refreshProgress(db, '2026-11-27');
  expect(again.justEarned).toEqual([]);
  expect(again.earned).toEqual(['first-entry', 'streak-3']);
});

test('export JSON has no database ids, oldest first', async () => {
  await addEntry(db, entry('2026-11-26', 'sadness', 'sau'));
  await addEntry(db, entry('2026-11-20', 'enjoyment', 'trước'));
  const doc = buildExport(await listEntries(db), new Date('2026-11-27T00:00:00Z'));
  expect(doc.entryCount).toBe(2);
  expect(doc.entries.map((e) => e.text)).toEqual(['trước', 'sau']);
  expect(doc.entries[0]).not.toHaveProperty('id');
  expect(doc.exportedAt).toBe('2026-11-27T00:00:00.000Z');
});
