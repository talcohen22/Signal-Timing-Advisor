import { DIRECTIONS, type DecisionKind, type Dir, type Intersection, type Split, type Status } from '../types';

export const SATURATION_FLOW = 1800;
export const MIN_GREEN = 10;
export const NEAR_PERCENT = 85;
export const OVER_PERCENT = 100;

export type DirResult = {
  dir: Dir;
  volume: number | null;
  /** Volume as a percent of capacity; null when the volume is unknown. */
  load: number | null;
  excess: number | null;
};

export type Evaluation = { directions: DirResult[]; worst: DirResult | null };

export const totalGreen = (i: Intersection) => i.greenNS + i.greenEW;

export const splitFromNS = (i: Intersection, greenNS: number): Split => ({
  greenNS,
  greenEW: totalGreen(i) - greenNS,
});

export function evaluate(i: Intersection, split: Split): Evaluation {
  const directions = DIRECTIONS.map((dir): DirResult => {
    const green = dir === 'N' || dir === 'S' ? split.greenNS : split.greenEW;
    const capacity = (SATURATION_FLOW * green) / i.cycle;
    const volume = i.volume[dir];
    const known = volume !== null && i.timingValid;
    return {
      dir,
      volume,
      load: known ? (volume / capacity) * 100 : null,
      excess: known ? Math.max(0, Math.round(volume - capacity)) : null,
    };
  });
  const worst = directions.reduce<DirResult | null>(
    (best, d) => (d.load !== null && (best === null || d.load > best.load!) ? d : best),
    null,
  );
  return { directions, worst };
}

export const hasBlockingIssue = (i: Intersection) => i.issues.some((issue) => issue.severity === 'blocking');

export function levelOf(load: number): 'over' | 'near' | 'ok' {
  const percent = Math.round(load);
  if (percent >= OVER_PERCENT) return 'over';
  return percent >= NEAR_PERCENT ? 'near' : 'ok';
}

export function statusOf(i: Intersection, split: Split = i): Status {
  if (hasBlockingIssue(i)) return 'data';
  return levelOf(evaluate(i, split).worst!.load!);
}

/** Why the intersection does or does not need attention, under the given split (default: current). */
export function explain(i: Intersection, split: Split = i): string {
  const { worst } = evaluate(i, split);
  const worstText = worst ? `${worst.dir} is at ${Math.round(worst.load!)}%` : '';
  const blocking = i.issues.filter((issue) => issue.severity === 'blocking');
  if (blocking.length > 0) {
    const known = worst ? ` Busiest known direction: ${worstText}.` : '';
    return `${blocking.map((issue) => issue.message).join(' ')}${known}`;
  }
  if (worst!.excess! > 0) return `${worstText}: ${worst!.excess} veh/h more than it can pass.`;
  const level = levelOf(worst!.load!);
  if (level === 'over') return `${worstText}: no spare capacity.`;
  if (level === 'near') return `${worstText}: close to its limit.`;
  return `${worstText}, the busiest direction. There is spare capacity.`;
}

/**
 * Tries every whole-second split and keeps the one with the lowest worst-direction load.
 * Returns null when the data cannot be trusted.
 */
export function recommend(i: Intersection): Split | null {
  if (hasBlockingIssue(i)) return null;
  let best: { split: Split; load: number; shift: number } | null = null;
  for (let ns = MIN_GREEN; ns <= totalGreen(i) - MIN_GREEN; ns++) {
    const split = splitFromNS(i, ns);
    const load = evaluate(i, split).worst!.load!;
    const shift = Math.abs(ns - i.greenNS);
    const better = !best || load < best.load - 1e-9 || (load < best.load + 1e-9 && shift < best.shift);
    if (better) best = { split, load, shift };
  }
  return best?.split ?? null;
}

export function kindOf(i: Intersection, split: Split): DecisionKind {
  if (split.greenNS === i.greenNS) return 'keep';
  return split.greenNS === recommend(i)?.greenNS ? 'recommended' : 'custom';
}

/** Validates the North-South green typed by the engineer. Returns an error message or null. */
export function greenError(i: Intersection, text: string): string | null {
  const max = totalGreen(i) - MIN_GREEN;
  if (text.trim() === '') return 'Enter a number of seconds.';
  const value = Number(text);
  if (!Number.isInteger(value)) return 'Use whole seconds.';
  if (value < MIN_GREEN) return `At least ${MIN_GREEN}s, so pedestrians can cross.`;
  if (value > max) return `At most ${max}s, so East-West keeps ${MIN_GREEN}s.`;
  return null;
}
