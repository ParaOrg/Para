# 01: Lane sides in the published map

Status: ready-for-agent
Type: task
Blocked by: none

## What to build

The data the stripes need, and its reader. No change on screen.

A stripe off the centre lane is drawn with MapLibre's `line-offset`, which is measured to the right of the line's own drawing direction. A direction's line can't be reversed, because it also draws the lit line, its chevrons and the ride. At rest the map draws one direction per route, chosen by where the commuter is (`restingDirections`, `model/compass-way.ts`). So the publish gives every off-centre direction a **lane side**, +1 or −1, and the style multiplies the lane's offset by it (ticket 02). See the README, "What the code changes in the design's assumptions" 1.

1. **The lanes**, in a new pure model file `src/features/routes/model/lanes.ts` (no MapLibre, no React; the publish and the map both read it):
   - `LANE` by livery: `jeep` 0, `uv-express` +1, `bus` −1, `ejeep` +2, `edsa-carousel` −2. Trains and the ferry have no lane.
   - `laneOf(direction): number | null`, through `liveryOf` (`model/liveries.ts`). P2P wears UV Express's colour and goes in its lane; the tricycle wears Jeep's and goes in the centre (README question 1).
2. **The sides**, worked out by the publish in a new `scripts/publish/lane-sides.mjs`, a pure `laneSides(variants)` that returns a side for each drawn direction whose lane isn't 0, plus the stretches left split:
   - Read each direction's published full line (`shape`, the line the map draws from z15).
   - Two directions share a stretch where one runs within 12 m of the other, both heading the same way (within 30°: *parallel*) or opposite ways (within 30° of opposite: *anti-parallel*), for 100 m or more. Sample every 10 m, weight each pair by its metres, and use a grid so a thousand directions stay fast.
   - Parallel pairs want the same side, anti-parallel pairs opposite sides. Settle the heaviest pairs first, with a union–find that carries parity (a maximum spanning forest). The lanes don't matter here: a bus at −1 and a UV Express at +1 on one stretch must agree just as two buses do.
   - Each group's sides are fixed so that its longest direction gets +1 when its line runs north, or east on a line that runs mainly east–west. The first point to the last decides, by `stepBetween` and `boundOfStep` from `model/compass-way.ts`. Ties are broken by id, so the same rows always give the same file.
   - Pairs whose sides couldn't agree are returned with their metres, for the report.
   - On today's data this leaves 2.1% of about 243 km of shared stretches split. Giving each line a side by its ends alone leaves 4.2% (README).
3. **The field**: `lane_side` on each index row whose lane isn't 0, written by the publish (`assemble.mjs` or `shapes.mjs` `indexRowsOf`; pick one and say why). Every jeep, train and ferry row stays byte for byte what it was. Adding a field is not a new shape, so `MAP_FILE_SCHEMA` stays 6 (`published/map-file.ts`). The older shapes' rows may carry it, because their readers drop fields they don't know.
4. **The reader**: `rawDirectionSchema` (`model/direction-schema.ts`) reads `lane_side` as an optional `1 | -1`, and the app calls it `laneSide`. Absent, it means +1. Any other value reads as absent (`z.catch`), so one bad row never makes the app refuse the whole map. The studio's live rows don't have it.
5. **The report**: `scripts/checks/check-map-data.mjs` adds a *note*, not a problem or a warning, for an off-centre direction with no `lane_side` and for each split stretch over 200 m, with the two routes' names. Main's scheduled publish runs `main`'s code and copies its data into staging, so until this is released staging's index loses the field at each publish. A problem there would turn staging red.
6. **The data**: regenerate `public/data/` with this branch's code in the same PR. The publish reads with the publishable key committed in `.env.production`. Then ask the coordinator to release it to `main` soon, before the next scheduled publish.

## Files it touches

- `src/features/routes/model/lanes.ts` (new)
- `src/features/routes/model/direction-schema.ts`
- `scripts/publish/lane-sides.mjs` (new), `scripts/publish/assemble.mjs` or `scripts/publish/shapes.mjs`, `scripts/publish/publish-map.mjs` (only to print the split stretches, if needed)
- `scripts/checks/check-map-data.mjs`
- `public/data/index*.json` (regenerated)
- `tests/unit/lanes-test.mjs`, `tests/unit/lane-sides-test.mjs` (new), `tests/unit/publish-assemble-test.mjs`, `tests/unit/map-file-test.mjs`

## Acceptance checks

- Every published direction whose lane isn't 0 carries `lane_side` of 1 or −1. No jeep, train or ferry row changes.
- A route's two directions, where they run the same street opposite ways, get opposite sides.
- The app reads the index with and without the field, and `laneSide` is `1 | -1 | undefined`.
- Publishing the same rows twice gives the same bytes.
- `npm run check` passes. Nothing under `src/features/routes/map/` changes, so the page's size and look can't move.

## Tests

- `lanes-test`: `laneOf` for every `TransportMode`, with and without a train's route code. Trains and the ferry give null, and P2P and the tricycle follow their livery.
- `lane-sides-test`, on fixtures:
  - One route's two directions, anti-parallel, get opposite sides.
  - Two bus routes the same way along one road get the same side.
  - A bus and a UV Express route running opposite ways get opposite sides.
  - Lines that only cross get no pair.
  - A triangle that can't agree keeps its heaviest pairs and reports the light one split, with its metres.
  - A lone line's side follows the north/east rule.
  - The result doesn't depend on the rows' order.
  - 200 synthetic lines finish well under a second.
- `publish-assemble-test`: a jeep row's text is unchanged, and a bus row ends with its `lane_side`.
- `map-file-test`: an index row with `lane_side` reads, as does one without, and a value other than ±1 reads as absent.
