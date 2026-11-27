import type { DayKey } from './dates';
import type { Emotion } from './emotions';

export interface Entry {
  id: number;
  /** ISO timestamp of creation. */
  createdAt: string;
  /** Local calendar day the entry belongs to. */
  day: DayKey;
  text: string;
  /** What the model suggested (null if the model failed to load). */
  predicted: Emotion | null;
  /** Model confidence for `predicted`, 0..1. */
  confidence: number | null;
  /** The label the user confirmed or chose. Always set. */
  emotion: Emotion;
}

export type NewEntry = Omit<Entry, 'id'>;
