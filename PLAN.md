# Signal Timing Advisor: Plan

Single page, no backend. React + TypeScript + Vite + MUI (custom theme), localStorage.

## Core logic
- **Load** per direction = `volume / (1800 × green / cycle)`. Excess = `max(0, volume − capacity)` veh/h.
- **Status** (worst direction): ≥100% *Over capacity*, 85–99% *Near capacity*, <85% *OK*, plus *Data issue*.
- **Why**: one sentence, e.g. "E is at 105%: 40 veh/h more than it can pass."
- **Recommendation**: total green = current NS + EW. Try every whole-second split (min 10s each) and pick the lowest worst-direction load. If that is still ≥85%, say "retiming alone won't fix this".

## 1. Data model
```ts
type Dir = 'N'|'S'|'E'|'W';
type Issue = { dir?: Dir; severity: 'info'|'blocking'; message: string };
type Intersection = { id: string; name: string; cycle: number;
  greenNS: number; greenEW: number; volume: Record<Dir, number|null>; issues: Issue[] };
type Decision = { intersectionId: string; kind: 'recommended'|'custom'|'keep';
  greenNS: number; greenEW: number; note: string; savedAt: string };
```
The CSV ships as is and is parsed and cleaned at load. localStorage holds only decisions (versioned key).

## 2. Components and files
```
src/
  data/sensors.csv
  logic/parse.ts  metrics.ts  logic.test.ts
  state/useDecisions.ts        // localStorage
  components/
    IntersectionTable.tsx      // MUI table: sort (default worst first), search, status filter
    DetailDrawer.tsx           // why, data warnings, save/clear decision, note
    TimingEditor.tsx           // NS slider + input (EW = rest); current / recommended / yours
    LoadBar.tsx  StatusChip.tsx
  theme.ts  types.ts  App.tsx
```
Table columns: intersection, status, worst load, why, current split, recommended split, decision (with its resulting load).

## 3. Edge cases (found in this data)
| Case | Handling |
|---|---|
| `main & 1st` casing | Merge, ignoring case and extra spaces |
| Oak & 5th E listed twice, identical | Count once, show info note |
| Station & Mill S volume empty | *Data issue*; show known directions; no recommendation |
| River & Elm W = 4900 (above 1800, impossible for one lane) | *Data issue*; treat as missing; no recommendation |

Also: conflicting duplicates, missing direction or inconsistent green/cycle are blocking issues. Inputs are clamped to whole seconds within limits. Corrupt or unavailable localStorage must not crash the app.

## 4. Ambiguities and assumed answers
1. **Effect of a timing**: load % and excess veh/h per direction, before → after. No delay or queue simulation.
2. **Goal of "better split"**: minimize the busiest direction's load, not total delay.
3. **Data issues**: the engineer can still try timings and save a decision, but unknown directions show "?". No volume editing.
4. **Saved decision**: does not change the sensor data. Status stays "as measured"; the decision column shows the planned result. One editable decision per intersection.
5. **One hour of data**: recommendation applies to similar traffic only; the UI says so.
6. **Yellow/all-red**: `cycle − greenNS − greenEW` (10s everywhere here).

## Order of work (about 60 min)
Scaffold and theme (10), logic and tests (15), table (15), drawer and decisions (15), check and README (5).

**Out of scope:** backend, CSV upload, multi-hour data, export.
