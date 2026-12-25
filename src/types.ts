export const DIRECTIONS = ['N', 'S', 'E', 'W'] as const;
export type Dir = (typeof DIRECTIONS)[number];

export type Issue = { dir?: Dir; severity: 'info' | 'blocking'; message: string };

export type Intersection = {
  id: string;
  name: string;
  /** False when the green or cycle times cannot be used; the three numbers are then 0. */
  timingValid: boolean;
  cycle: number;
  greenNS: number;
  greenEW: number;
  volume: Record<Dir, number | null>;
  issues: Issue[];
};

export type Split = { greenNS: number; greenEW: number };

export type DecisionKind = 'recommended' | 'custom' | 'keep';

export type Decision = Split & {
  intersectionId: string;
  kind: DecisionKind;
  note: string;
  savedAt: string;
};

export type Status = 'over' | 'near' | 'data' | 'ok';
