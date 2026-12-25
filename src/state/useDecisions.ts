import { useEffect, useState } from 'react';
import type { Decision, Intersection } from '../types';
import { readDecisions, STORAGE_KEY, writeDecision, type Decisions } from './decisionStorage';

const browserStorage = () => window.localStorage;

export function useDecisions(intersections: Intersection[]) {
  const [initial] = useState(() => readDecisions(browserStorage, intersections));
  const [decisions, setDecisions] = useState<Decisions>(initial.decisions);
  const [error, setError] = useState<string | null>(initial.error);

  // Pick up changes saved in other tabs.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY) return;
      const latest = readDecisions(browserStorage, intersections);
      setDecisions(latest.decisions);
      setError(latest.error);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [intersections]);

  /** A null decision removes the entry. Returns false when the browser did not store the change. */
  const persist = (id: string, decision: Decision | null) => {
    setDecisions((current) => {
      const { [id]: _previous, ...rest } = current;
      return decision ? { ...rest, [id]: decision } : rest;
    });
    try {
      writeDecision(browserStorage(), id, decision);
      setError(null);
      return true;
    } catch {
      setError('This browser blocked saving. Changes will be lost when the page closes.');
      return false;
    }
  };

  return {
    decisions,
    error,
    dismissError: () => setError(null),
    save: (decision: Decision) => persist(decision.intersectionId, decision),
    remove: (id: string) => persist(id, null),
  };
}
