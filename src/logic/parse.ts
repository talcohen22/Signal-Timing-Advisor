import { DIRECTIONS, type Dir, type Intersection, type Issue } from '../types';
import { MIN_GREEN, SATURATION_FLOW } from './metrics';

const HEADER = 'intersection,direction,vehicles_per_hour,green_sec,cycle_sec';

type Line = { number: number; name: string; cells: string[] };
type Row = { dir: Dir; volumeText: string; green: number; cycle: number };

export type SensorData = { intersections: Intersection[]; warnings: string[] };

const isDir = (value: string): value is Dir => (DIRECTIONS as readonly string[]).includes(value);
const isSeconds = (value: number) => Number.isInteger(value) && value > 0;

function readVolume(dir: Dir, rows: Row[], issues: Issue[]): number | null {
  const block = (message: string) => {
    issues.push({ dir, severity: 'blocking', message });
    return null;
  };
  if (rows.length === 0) return block(`${dir} has no sensor row.`);
  const texts = new Set(rows.map((row) => row.volumeText));
  if (texts.size > 1) return block(`${dir} is listed more than once with different volumes.`);
  if (rows.length > 1) {
    issues.push({ dir, severity: 'info', message: `${dir} was listed ${rows.length} times with the same values; counted once.` });
  }
  const text = rows[0].volumeText;
  if (text === '') return block(`${dir} volume is missing.`);
  const volume = Number(text);
  if (!Number.isFinite(volume) || volume < 0) return block(`${dir} volume "${text}" is not a valid number.`);
  if (volume > SATURATION_FLOW) {
    return block(`${dir} volume ${volume} veh/h is more than one lane can pass (${SATURATION_FLOW}). Check the sensor.`);
  }
  return volume;
}

/** Returns the shared timing, or the reason it cannot be used. */
function readTiming(rows: Row[]): { cycle: number; greenNS: number; greenEW: number } | string {
  if (rows.some((r) => !isSeconds(r.green) || !isSeconds(r.cycle))) {
    return 'Green and cycle times must be positive whole numbers.';
  }
  const single = (values: number[]) => (new Set(values).size === 1 ? values[0] : null);
  const cycle = single(rows.map((r) => r.cycle));
  const greenNS = single(rows.filter((r) => r.dir === 'N' || r.dir === 'S').map((r) => r.green));
  const greenEW = single(rows.filter((r) => r.dir === 'E' || r.dir === 'W').map((r) => r.green));
  if (cycle === null) return 'Rows disagree on the cycle length.';
  if (greenNS === null) return 'N and S must have one shared green time.';
  if (greenEW === null) return 'E and W must have one shared green time.';
  if (greenNS < MIN_GREEN || greenEW < MIN_GREEN) return `A green time is below ${MIN_GREEN} seconds.`;
  if (greenNS + greenEW > cycle) return 'Green time is longer than the cycle.';
  return { cycle, greenNS, greenEW };
}

/** A problem in one intersection's rows is reported on that intersection only. */
function buildIntersection(id: string, lines: Line[]): Intersection {
  const issues: Issue[] = [];
  const rows: Row[] = [];
  for (const { number, cells } of lines) {
    const ignore = (reason: string) =>
      issues.push({ severity: 'blocking', message: `Line ${number} was ignored: ${reason}.` });
    if (cells.length !== 5) {
      ignore(`expected 5 columns, found ${cells.length}`);
      continue;
    }
    const [, rawDir, volumeText, greenText, cycleText] = cells;
    const dir = rawDir.toUpperCase();
    if (!isDir(dir)) {
      ignore(`unknown direction "${rawDir}"`);
      continue;
    }
    rows.push({ dir, volumeText, green: Number(greenText), cycle: Number(cycleText) });
  }

  const timing = readTiming(rows);
  if (typeof timing === 'string') issues.push({ severity: 'blocking', message: timing });

  const volume = {} as Intersection['volume'];
  for (const dir of DIRECTIONS) {
    volume[dir] = readVolume(dir, rows.filter((row) => row.dir === dir), issues);
  }

  return {
    id,
    name: lines[0].name,
    ...(typeof timing === 'string'
      ? { timingValid: false, cycle: 0, greenNS: 0, greenEW: 0 }
      : { timingValid: true, ...timing }),
    volume,
    issues,
  };
}

export function parseSensorCsv(csv: string): SensorData {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0]?.trim() !== HEADER) throw new Error(`The first line must be "${HEADER}".`);

  const warnings: string[] = [];
  const groups = new Map<string, Line[]>();
  lines.slice(1).forEach((text, index) => {
    if (!text.trim()) return;
    const number = index + 2;
    const cells = text.split(',').map((cell) => cell.trim());
    const name = cells[0].replace(/\s+/g, ' ');
    if (!name) {
      warnings.push(`Line ${number} was ignored: the intersection name is empty.`);
      return;
    }
    const id = name.toLowerCase();
    groups.set(id, [...(groups.get(id) ?? []), { number, name, cells }]);
  });
  return { intersections: [...groups].map(([id, group]) => buildIntersection(id, group)), warnings };
}
