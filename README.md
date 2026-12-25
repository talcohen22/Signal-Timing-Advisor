# Signal Timing Advisor

A tool for city traffic engineers: which intersections are struggling, why, and how to split the green time.

- **See what needs attention:** summary cards and a table with status, busiest load and the reason. Search and filter by status.
- **Get a recommendation:** a North-South / East-West split that eases the busiest direction.
- **Try before deciding:** change the green time and compare load per direction: current, recommended and yours.
- **Keep decisions:** save a timing with a note, or clear it.

## Run it

Needs Node 20.19+ or 22.12+.

```
npm install
npm run dev       # open the printed URL
npm test
npm run build     # type check and production build
```

## How it works

- Capacity per direction = 1800 × green / cycle (vehicles per hour). **Load** = volume / capacity.
- Status follows the busiest direction: 100% or more is over capacity, 85-99% is near capacity, lower is OK. Missing or impossible readings show as a data issue.
- The recommendation tries every whole-second split, at least 10s each, and keeps the one with the lowest busiest-direction load.

## Summary cards

- **Most urgent:** the highest load at or above 85%, using saved timings where there are any.
- **Biggest win from retiming:** where the recommended split lowers the busiest direction the most. It skips intersections whose saved timing differs from the current one.
- **Decisions made:** how many intersections have a saved decision, and how many have data issues.

The first two cards open the intersection when clicked.

## Sorting

- Status and load use the saved timing where there is one.
- By default the table is sorted by status: over capacity, near capacity, data issue, OK. Within a status, the higher load comes first.
- Click **Intersection**, **Status** or **Worst load** to sort by it, and again to reverse. Names start A-Z; the others start with the worst.
- A data-issue row is ranked and measured by its known directions only, so it can sit below a less busy intersection.
- The sort order is not remembered after a reload.

## Key decisions

- **localStorage for decisions.** There is no backend, the data is a few small records, and they must survive a reload. The cost: they live in one browser, are not shared between engineers, and are lost if site data is cleared.
- **Sensor file used as exported** (`src/data/sensors.csv`). It is cleaned on load: name casing is merged and identical duplicate rows count once.
- **No guessing bad data.** A missing or impossible reading gets no recommendation. A bad row flags its own intersection; the others still load.
- **Saving changes one entry at a time,** so open tabs do not overwrite each other. If two tabs save the same intersection, the last save wins.
- **Status follows the saved timing.** Once a new split is saved, status, load, sorting and cards show the planned result, marked "With your timing". Today's load stays visible beside the decision. The real signal is not changed by this tool.
- **Calculations are separate from the UI** (`src/logic/`) and covered by tests.

## Assumptions

- One lane per direction, 1800 vehicles per hour of green. North with South and East with West.
- Cycle length, yellow and all-red time are fixed.
- "Better" means a lower load on the busiest direction, not lower total delay.
- The data covers one hour, so advice applies to periods with similar traffic.

## Out of scope

Backend, user accounts, CSV upload, editing volumes, data for more than one hour, delay or queue simulation, multiple lanes, changing the cycle length, export.

## What I'd do next

1. Show congestion and data issues as separate tags, so one does not hide the other.
2. Use data from several hours and recommend a split per time of day.
3. Estimate delay, not only load.
4. Add a shared backend with decision history: who changed what, and when.
