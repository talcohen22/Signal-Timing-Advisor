import type { Decisions } from '../state/decisionStorage';
import type { Decision, Intersection, Split, Status } from '../types';
import { evaluate, explain, NEAR_PERCENT, recommend, statusOf, type DirResult } from './metrics';

export type Row = {
  intersection: Intersection;
  /** Status and worst load under the saved timing, or the current one when nothing is saved. */
  status: Status;
  worst: DirResult | null;
  /** Worst load on the street today. */
  measuredWorst: DirResult | null;
  why: string;
  /** Reason under the saved timing; null when there is no decision or it keeps the current split. */
  decidedWhy: string | null;
  recommended: Split | null;
  decision: Decision | undefined;
};

export type SortKey = 'name' | 'status' | 'load';
export type Sort = { key: SortKey; direction: 'asc' | 'desc' };

export function buildRows(intersections: Intersection[], decisions: Decisions): Row[] {
  return intersections.map((intersection) => {
    const decision = decisions[intersection.id];
    return {
      intersection,
      status: statusOf(intersection, decision ?? intersection),
      worst: evaluate(intersection, decision ?? intersection).worst,
      measuredWorst: evaluate(intersection, intersection).worst,
      why: explain(intersection),
      decidedWhy: decision && decision.greenNS !== intersection.greenNS ? explain(intersection, decision) : null,
      recommended: recommend(intersection),
      decision,
    };
  });
}

const RANK: Record<Status, number> = { over: 3, near: 2, data: 1, ok: 0 };

export function filterAndSort(rows: Row[], search: string, status: Status | 'all', sort: Sort): Row[] {
  const query = search.trim().toLowerCase();
  const load = (row: Row) => row.worst?.load ?? -1;
  const compare: Record<SortKey, (a: Row, b: Row) => number> = {
    name: (a, b) => a.intersection.name.localeCompare(b.intersection.name),
    status: (a, b) => RANK[a.status] - RANK[b.status] || load(a) - load(b),
    load: (a, b) => load(a) - load(b),
  };
  const sign = sort.direction === 'asc' ? 1 : -1;
  return rows
    .filter((row) => status === 'all' || row.status === status)
    .filter((row) => row.intersection.name.toLowerCase().includes(query))
    .sort((a, b) => sign * compare[sort.key](a, b));
}

export type Summary = {
  /** Busiest intersection at or above the "near capacity" level, counting saved timings. */
  urgent: Row | null;
  /** Intersection, among those staying on the current timing, whose busiest direction improves the most with the recommended split. */
  gain: { row: Row; from: number; to: number } | null;
  decided: number;
  total: number;
  dataIssues: number;
};

export function summarize(rows: Row[]): Summary {
  // A "keep current" decision changes nothing on the street, so the intersection stays a candidate.
  const open = rows.filter((row) => !row.decision || row.decision.greenNS === row.intersection.greenNS);
  const urgent = rows
    .filter((row) => Math.round(row.worst?.load ?? 0) >= NEAR_PERCENT)
    .sort((a, b) => b.worst!.load! - a.worst!.load!)[0];
  const gain = open
    .flatMap((row) => {
      if (!row.recommended) return [];
      const from = row.measuredWorst!.load!;
      const to = evaluate(row.intersection, row.recommended).worst!.load!;
      return Math.round(from) > Math.round(to) ? [{ row, from, to }] : [];
    })
    .sort((a, b) => b.from - b.to - (a.from - a.to))[0];
  return {
    urgent: urgent ?? null,
    gain: gain ?? null,
    decided: rows.filter((row) => row.decision).length,
    total: rows.length,
    dataIssues: rows.filter((row) => row.status === 'data').length,
  };
}
