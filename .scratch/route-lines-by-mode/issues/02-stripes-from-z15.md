# 02: Stripes from z15

Status: blocked
Type: task
Blocked by: 01

## What to build

On the public map, from z15, each road route is drawn as a stripe in its mode's lane and colour. Below z15 it stays today's one pale-violet line. The studio and the contributor page don't change.

1. **The lane's offset comes from the data.** `routesData` (`map/saved-routes-data.ts`) gives each feature `side: laneSide ?? 1` (ticket 01). This is the only change in code the studio shares.
2. **The stripe layers**, in a new public-only module (for example `src/features/routes/map/mode-stripes.ts`), on the `saved-routes` source. They sit above the violet road layer and the trains' pale layers, and under the lit casing (`SELECTED_CASING`, `saved-routes-layers.ts`). One layer per lane, from `model/lanes.ts`:
   - **Filter:** the lane's modes and `line == ''`, so no train. The ferry has no lane.
   - **Width:** 2.5 px at z15, 3.5 px at z16, 5 px at z18, flat outside.
   - **Offset:** lane × width × `['get', 'side']` at each of those stops, so neighbouring stripes touch with no gap. The offset is data-driven, so all the stripe layers share one GL program.
   - **Colour:** the livery's line colour, `LIVERY_LINE[…].line` (`livery-line.ts`): Card/Jeep, Card/Bus, Card/UVExpress, Card/Ejeep, and Card/Red/Red-surface for the Carousel.
   - **Casing:** UV Express and E-Jeep get a casing layer under the stripe, 2 px wider, in the same lane, in Map/RouteLine/casing (README question 6).
   - **Carousel dash:** a layer over the Carousel's stripe, 0.4 of its width, `line-dasharray` 4 on, 5 off in width units (the legend's 16:20 at 4 px), in the white from README question 7.
   - **Fade-in:** `line-opacity` goes from 0 at z14.5 to 1 at z15.
3. **The violet road line fades out** across z14.5–z15. On the public map only, its `line-opacity` becomes `['interpolate', ['linear'], ['zoom'], 14.5, 1, 15, <1 for the ferry, else 0>]`, so the ferry keeps its violet line (README question 2). Keep the layer drawn rather than giving it a `maxzoom`. The full-line read (`use-saved-routes.ts`, `readInView`) and the suites query `saved-routes-line` at street zoom, and MapLibre's query finds features drawn at opacity 0, as the tap target's are.
4. **Facing directions only.** `useFacingRoutes` (`map/resting-map.ts`) sets the facing filter on the stripe layers as well as on `RESTING_LAYERS`. The stripe layers get a public-only list of their own. They never go in `RESTING_LAYERS`, which the studio's hiding filter loops over (`use-saved-routes-layers.ts`), and the studio has no stripe layers.
5. **Wiring without growing held files.** `public-map-app.tsx` (342 of 343 lines), `saved-routes-layers.ts` and `use-saved-routes.ts` are at their baseline (`scripts/checks/long-files-baseline.json`). Add the layers from `useFacingRoutes`, or a public-only hook it calls, which the page already runs. Add them on the first style, and again after a basemap switch if `styleTransform` (`basemap.ts`) doesn't carry them over, as it carries today's layers.
6. **The warm-up.** Compile the stripes' program and the dash's at idle, the way `warm-programs.ts` does for the lit layers, on the public map only. Otherwise the first zoom past z15 compiles them mid-gesture.
7. **The budget.** Check in the build manifest that the new module isn't in `shared`, and state the build's "MapLibre, React and the shared code" line in the PR. If it is in `shared`, or the page's opening grows, move the stripes into a lazy chunk loaded at the first idle, as `dressings-loader.ts` does. They're needed only from z15.
8. **Frame rate.** Measure the phone-speed numbers (`scripts/research/phone-speed-parts.mjs`) panning at z16 over Cubao, before and after, and put them in the PR (the design's build note). Heavy runs go on CI, not the PC.

## Files it touches

- `src/features/routes/map/mode-stripes.ts` (new; name it for what it is)
- `src/features/routes/map/saved-routes-data.ts` (`side`)
- `src/features/routes/map/resting-map.ts`
- `src/features/routes/map/warm-programs.ts`, or the public-only caller that hands it twins
- `src/design-system/foundation/map-colours.ts`, only if the owner adds the dash's colour (question 7)
- `tests/unit/mode-stripes-test.mjs` (new), `tests/unit/gl-programs-test.mjs`, `tests/unit/resting-map-test.mjs`, `tests/e2e/commuter-test.mjs`

## Acceptance checks

- At z14 and below the public map looks as it does today: one violet line per facing road route, and each train in its pale.
- From z15 a jeep-only street shows one blue stripe where the violet line was. A road with jeep and bus shows blue in the centre and orange in the bus lane. A route and its other direction (Vice Versa) put their stripe on the same side of the road.
- UV Express and E-Jeep stripes are cased; the Carousel's has its white dash.
- The trains keep their pale lines and the ferry its violet line at every zoom.
- The studio and the contributor page are unchanged: no stripe layer exists there.
- Taps, the lit lines, the chevrons and the full-line read work as before.
- `npm run check` passes. The shared-code weight stays under 416 kB gz, with the number in the PR. The phone-speed numbers are in the PR.

## Tests

- `mode-stripes-test`, read from the layer specs:
  - one stripe layer per lane, with its offset sign and the width stops;
  - the colour tokens;
  - casings only for UV Express and E-Jeep, and the dash only for the Carousel;
  - no layer takes a train or the ferry.
- `gl-programs-test`: the stripe layers share one program, and the warm-up has twins for it and for the dash.
- `resting-map-test`: the facing filter reaches the stripe layers, and `RESTING_LAYERS` is unchanged.
- `commuter-test`:
  - at z13 `queryRenderedFeatures` finds no feature in any stripe layer;
  - at z16 over a road where a bus and a jeep both run (pick a pair from today's data), the bus is in the bus layer and the jeep in the jeep layer;
  - the bus layer's offset for that feature has the sign of its `lane_side`;
  - after Vice Versa, the bus stripe stays on the same side.
- `studio-scale-test`: the studio map has no stripe layer, and `contribute-test` the same for the contributor page.
- Screenshots at z14, z15 and z16 over Cubao for the owner, Monochrome and Colour.
