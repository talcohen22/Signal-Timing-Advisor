import { describe, expect, it } from 'vitest';
import csv from '../data/sensors.csv?raw';
import { BACKUP_KEY, readDecisions, STORAGE_KEY, writeDecision } from '../state/decisionStorage';
import { evaluate, explain, greenError, recommend, statusOf } from './metrics';
import { parseSensorCsv } from './parse';
import { buildRows, summarize } from './rows';

const all = parseSensorCsv(csv).intersections;
const get = (id: string) => all.find((i) => i.id === id)!;

describe('parsing the sensor export', () => {
  it('merges name casing into 5 intersections', () => {
    expect(all.map((i) => i.name)).toEqual(['Main & 1st', 'Oak & 5th', 'Harbor & Pine', 'Station & Mill', 'River & Elm']);
  });
  it('counts an identical duplicate once', () => {
    expect(get('oak & 5th').volume.E).toBe(790);
    expect(get('oak & 5th').issues.map((x) => x.severity)).toEqual(['info']);
  });
  it('rejects missing and impossible volumes', () => {
    expect(get('station & mill').volume.S).toBeNull();
    expect(get('river & elm').volume.W).toBeNull();
  });
  it('explains a bad file', () => {
    expect(() => parseSensorCsv('a,b')).toThrow(/first line/);
  });
});

describe('metrics', () => {
  it('sets status from the worst direction', () => {
    expect(all.map((i) => statusOf(i))).toEqual(['near', 'over', 'near', 'data', 'data']);
  });
  it('computes excess vehicles', () => {
    const oak = get('oak & 5th');
    expect(evaluate(oak, oak).worst).toMatchObject({ dir: 'E', excess: 40 });
  });
  it('explains a chosen timing, not only the current one', () => {
    const main = get('main & 1st');
    expect(explain(main)).toMatch(/^N is at 90%/);
    expect(explain(main, { greenNS: 56, greenEW: 24 })).toMatch(/^E is at 65%/);
  });
  it('recommends the split with the lowest worst load', () => {
    expect(recommend(get('main & 1st'))).toEqual({ greenNS: 56, greenEW: 24 });
    expect(recommend(get('oak & 5th'))).toEqual({ greenNS: 17, greenEW: 33 });
    expect(recommend(get('harbor & pine'))).toEqual({ greenNS: 69, greenEW: 41 });
  });
  it('gives no recommendation on bad data', () => {
    expect(recommend(get('river & elm'))).toBeNull();
  });
  it('validates typed green time', () => {
    const main = get('main & 1st');
    for (const bad of ['', '9', '71', '20.5', 'x']) expect(greenError(main, bad)).not.toBeNull();
    for (const good of ['10', '70']) expect(greenError(main, good)).toBeNull();
  });
});

describe('dashboard summary', () => {
  it('picks the most urgent and the biggest win among undecided', () => {
    const s = summarize(buildRows(all, {}));
    expect(s.urgent?.intersection.name).toBe('Oak & 5th');
    expect(s.gain?.row.intersection.name).toBe('Main & 1st');
    expect(s).toMatchObject({ decided: 0, total: 5, dataIssues: 2 });
  });
  it('moves on after a decision', () => {
    const decision = { intersectionId: 'main & 1st', kind: 'recommended' as const, greenNS: 56, greenEW: 24, note: '', savedAt: new Date().toISOString() };
    const s = summarize(buildRows(all, { 'main & 1st': decision }));
    expect(s.gain?.row.intersection.name).toBe('Oak & 5th');
    expect(s.decided).toBe(1);
  });
});

describe('dashboard after returning to current', () => {
  it('shows a kept-current intersection as most urgent again', () => {
    const keep = { intersectionId: 'oak & 5th', kind: 'keep' as const, greenNS: 25, greenEW: 25, note: '', savedAt: new Date().toISOString() };
    const s = summarize(buildRows(all, { 'oak & 5th': keep }));
    expect(s.urgent?.intersection.name).toBe('Oak & 5th');
    expect(s.decided).toBe(1);
  });
});

describe('status after a decision', () => {
  const save = (id: string, greenNS: number, greenEW: number) =>
    buildRows(all, { [id]: { intersectionId: id, kind: 'custom', greenNS, greenEW, note: '', savedAt: new Date().toISOString() } });

  it('follows the saved timing', () => {
    const rows = save('oak & 5th', 17, 33);
    expect(rows.find((r) => r.intersection.id === 'oak & 5th')!.status).toBe('ok');
    expect(summarize(rows).urgent?.intersection.name).toBe('Harbor & Pine');
  });
  it('keeps an intersection urgent when the new timing does not fix it', () => {
    const rows = save('harbor & pine', 69, 41);
    expect(rows.find((r) => r.intersection.id === 'harbor & pine')!.status).toBe('near');
  });
});

describe('saved decisions', () => {
  it('survives corrupt or blocked storage', () => {
    expect(readDecisions(() => ({ getItem: () => '{oops' }), all).error).toBeTruthy();
    expect(readDecisions(() => { throw new Error('blocked'); }, all).decisions).toEqual({});
  });
  it('drops a decision that breaks the rules', () => {
    const bad = { intersectionId: 'main & 1st', kind: 'custom', greenNS: 75, greenEW: 5, note: '', savedAt: new Date().toISOString() };
    const result = readDecisions(() => ({ getItem: () => JSON.stringify({ 'main & 1st': bad }) }), all);
    expect(result.decisions).toEqual({});
    expect(result.error).toMatch(/1 saved/);
  });
});

describe('a bad row affects only its intersection', () => {
  const load = (from: string, to: string) => parseSensorCsv(csv.replace(from, to));
  const statuses = (data: ReturnType<typeof load>) => data.intersections.map((i) => statusOf(i));

  it.each([
    ['disagreeing green', 'Oak & 5th,N,410,25,60', 'Oak & 5th,N,410,26,60'],
    ['disagreeing cycle', 'Oak & 5th,N,410,25,60', 'Oak & 5th,N,410,25,70'],
    ['empty green', 'Oak & 5th,N,410,25,60', 'Oak & 5th,N,410,,60'],
  ])('%s', (_name, from, to) => {
    const data = load(from, to);
    expect(statuses(data)).toEqual(['near', 'data', 'near', 'data', 'data']);
    const oak = data.intersections[1];
    expect(oak.timingValid).toBe(false);
    expect(recommend(oak)).toBeNull();
    expect(evaluate(oak, oak).worst).toBeNull();
  });

  it('ignores a malformed line but keeps the timing', () => {
    const oak = load('Oak & 5th,N,410,25,60', 'Oak & 5th,N,410,25').intersections[1];
    expect(oak.timingValid).toBe(true);
    expect(oak.issues.map((x) => x.message).join(' ')).toMatch(/Line 6 was ignored/);
  });

  it('warns about a row with no name', () => {
    expect(load('Oak & 5th,N,', ',N,').warnings).toHaveLength(1);
  });
});

describe('writing decisions', () => {
  const memory = (initial?: string) => {
    const items = new Map<string, string>(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    };
  };
  const decision = (id: string) => ({ intersectionId: id, kind: 'keep' as const, greenNS: 40, greenEW: 40, note: '', savedAt: new Date().toISOString() });
  const keys = (s: ReturnType<typeof memory>) => Object.keys(JSON.parse(s.getItem(STORAGE_KEY)!));

  it('keeps entries written by others, including ones that no longer match', () => {
    const storage = memory(JSON.stringify({ 'gone & away': { old: true } }));
    writeDecision(storage, 'main & 1st', decision('main & 1st'));
    writeDecision(storage, 'oak & 5th', decision('oak & 5th'));
    expect(keys(storage)).toEqual(['gone & away', 'main & 1st', 'oak & 5th']);
    writeDecision(storage, 'main & 1st', null);
    expect(keys(storage)).toEqual(['gone & away', 'oak & 5th']);
  });
  it('backs up unreadable content before replacing it', () => {
    const storage = memory('{oops');
    writeDecision(storage, 'main & 1st', decision('main & 1st'));
    expect(storage.getItem(BACKUP_KEY)).toBe('{oops');
    expect(keys(storage)).toEqual(['main & 1st']);
  });
});
