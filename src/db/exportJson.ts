import type { Entry } from '@/domain/types';

export interface DiaryExport {
  app: 'MindVault';
  formatVersion: 1;
  exportedAt: string;
  entryCount: number;
  entries: Omit<Entry, 'id'>[];
}

/** Build the JSON document the user can save or share. Oldest entry first. */
export function buildExport(entries: readonly Entry[], now: Date = new Date()): DiaryExport {
  const sorted = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    app: 'MindVault',
    formatVersion: 1,
    exportedAt: now.toISOString(),
    entryCount: sorted.length,
    entries: sorted.map(({ id: _id, ...rest }) => rest),
  };
}

export function exportFileName(now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 10);
  return `mindvault-nhat-ky-${stamp}.json`;
}
