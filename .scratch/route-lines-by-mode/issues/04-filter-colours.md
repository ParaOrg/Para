# 04: The mode filter colours instead of hiding

Status: blocked
Type: task
Blocked by: 03

## What to build

With a mode filter on, the map shows that kind in its colour at every zoom and the rest at 25%, so it answers "where do the buses go?" from city zoom. Today the map hides the other kinds (`useFacingRoutes`, `map/resting-map.ts`; `tests/e2e/commuter-test.mjs`, "draws that kind alone"). The route list keeps filtering exactly as today; only the map changes.

1. **Every facing route stays drawn.** `useFacingRoutes` builds the resting layers' facing filter from every direction, not only those that pass the picks. The tap target (`HIT`) keeps today's filter, the picked kinds plus what is lit, so a faded line can't be tapped (README question 5).
2. **Which modes the picks keep, as data.** A new `modesOfPicks(picks): TransportMode[]` in `model/mode-filter.ts` gives the raw modes the style can match on: jeep → `jeepney`, ejeep → `e_jeepney`, uv → `uv_express`, bus → `bus`, p2p → `p2p` and `busway`, train → `lrt` and `mrt`, ferry → `ferry`. It must agree with `passesModePicks` for every mode, which a unit check holds.
3. **Below z15, the violet road line.** On the public map, while the picks are narrowed:
   - `line-color` is the picked modes' own colour (`LIVERY_LINE[liveryOf(…)].line`, a `match` on `mode`), else the violet;
   - `line-opacity` is 1 for the picked modes and 0.25 for the rest, under ticket 02's zoom fade-out.
4. **From z15, the stripes.** `line-opacity` is 1 for the picked modes and 0.25 for the rest, under the fade-in. Their colours don't change: a stripe already wears its mode's colour.
5. **The trains and the ferry.** With Train picked, each train's resting layer takes its line's colour (`Map/Rail/<line>/surface`, a constant). With Ferry picked, the ferry takes `Map/Ferry/surface`. Lines not picked are at 25%.
6. **All again** puts back ticket 02's paint exactly.
7. **The cost.** A pick changes data-driven paint, so MapLibre lays the source out again. Today's pick does the same with `setFilter`, so nothing is new. Taps and card picks stay free of it (ticket 03).
8. **Several layers of fade.** A picked card under a filter multiplies its 25% layer opacity with the kinds' own 25%. Say so in the PR with a screenshot, so the owner can judge it.

## Files it touches

- `src/features/routes/model/mode-filter.ts` (`modesOfPicks`)
- `src/features/routes/map/resting-map.ts`
- `src/features/routes/map/mode-stripes.ts` (from 02), for the paint the picks set
- `tests/unit/mode-filter-test.mjs`, `tests/unit/resting-map-test.mjs`, `tests/e2e/commuter-test.mjs`

## Acceptance checks

- Bus picked at z11: every bus line is orange, and every other line is violet at 25%. The trains are at 25% in their pale.
- Bus picked at z16: the bus stripes are at full, and the other stripes and tracks are at 25%.
- Train picked: the three lines are in their own colours (not the pale), and the road routes are at 25%.
- Picking several kinds (Jeepney and Bus) colours both.
- The route list lists only the kinds picked, as today. A tap on a faded line lists nothing new.
- All again: the map is exactly as after ticket 02.
- `npm run check` passes, and the shared-code weight is in the PR.

## Tests

- `mode-filter-test`: `modesOfPicks` agrees with `passesModePicks` for every `TransportMode` (with a train's route code where it needs one), for every single pick and for a pair.
- `resting-map-test`: the resting filter no longer narrows by picks, and the tap target still does.
- `commuter-test`: rewrite "the map keeps the kind picked: its own filter says so, and draws that kind alone". The new check: the filter says so, every facing route is drawn, the picked kind's features are at opacity 1 in its colour, and the rest are at 0.25. Read with `getPaintProperty` and `queryRenderedFeatures`. All again: every route at 1 in the violet.
- Screenshots for the owner: Bus picked at z11 and z16, and Train picked at z13.
