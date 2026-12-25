import { MIN_GREEN, totalGreen } from '../logic/metrics';
import type { Decision, Intersection } from '../types';

export const STORAGE_KEY = 'signal-advisor:decisions:v1';

export type Decisions = Record<string, Decision>;

export const BACKUP_KEY = `${STORAGE_KEY}:backup`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Changes one entry in the latest stored copy, so entries saved by other tabs,
 * or not matching the current data, are left as they are.
 * Unreadable content is copied to a backup key before being replaced.
 */
export function writeDecision(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string, decision: Decision | null) {
  const raw = storage.getItem(STORAGE_KEY);
  let stored: Record<string, unknown> = {};
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) throw new Error('not a record');
      stored = parsed;
    } catch {
      storage.setItem(BACKUP_KEY, raw);
    }
  }
  const { [id]: _previous, ...rest } = stored;
  storage.setItem(STORAGE_KEY, JSON.stringify(decision ? { ...rest, [id]: decision } : rest));
}

function isValid(value: unknown, i: Intersection): value is Decision {
  const d = value as Partial<Decision> | null;
  return (
    !!d &&
    d.intersectionId === i.id &&
    ['recommended', 'custom', 'keep'].includes(d.kind as string) &&
    Number.isInteger(d.greenNS) &&
    Number.isInteger(d.greenEW) &&
    d.greenNS! >= MIN_GREEN &&
    d.greenEW! >= MIN_GREEN &&
    d.greenNS! + d.greenEW! === totalGreen(i) &&
    typeof d.note === 'string' &&
    typeof d.savedAt === 'string' &&
    !Number.isNaN(Date.parse(d.savedAt))
  );
}

export function readDecisions(
  storage: () => Pick<Storage, 'getItem'>,
  intersections: Intersection[],
): { decisions: Decisions; error: string | null } {
  try {
    const raw = storage().getItem(STORAGE_KEY);
    if (raw === null) return { decisions: {}, error: null };
    const stored = JSON.parse(raw) as Record<string, unknown>;
    const decisions: Decisions = {};
    for (const i of intersections) {
      const value = stored[i.id];
      if (isValid(value, i)) decisions[i.id] = value;
    }
    const skipped = Object.keys(stored).length - Object.keys(decisions).length;
    return {
      decisions,
      error: skipped > 0 ? `${skipped} saved decision(s) no longer match the data and were not loaded. They are kept in this browser.` : null,
    };
  } catch {
    return { decisions: {}, error: 'Saved decisions could not be read from this browser. You are starting with none.' };
  }
}
