import type { Db } from './database';

export interface Settings {
  lockEnabled: boolean;
  earnedBadges: string[];
}

const DEFAULTS: Settings = { lockEnabled: false, earnedBadges: [] };

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const settings: Settings = { ...DEFAULTS, earnedBadges: [] };
  for (const { key, value } of rows) {
    try {
      if (key === 'lockEnabled') settings.lockEnabled = JSON.parse(value) === true;
      if (key === 'earnedBadges') {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed))
          settings.earnedBadges = parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // Ignore a corrupt value and keep the default.
    }
  }
  return settings;
}

export async function setSetting<K extends keyof Settings>(
  db: Db,
  key: K,
  value: Settings[K],
): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}
