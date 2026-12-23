# 02: Drop the copies of old code

Status: built (first part: #1647, second part: this ticket's second pull request)
Type: task
Blocked by: for two files only, pull requests #1633 (`basemap-host-test.mjs`) and #1641 with its follow-up (`babaan-side-test.mjs`)

Read `../spec.md` first; its rules apply.

## Why

When a function was rewritten for speed in October, its old version was pasted into the test and compared with the new one over the whole committed map. That proved the rewrite. It has been merged for weeks, so the copy now only says "never differ from October", even where October was wrong.

## Two kinds, treated differently

**A copy of replaced app code: remove it.** Replace it with expected values written out for small cases.

| File | Copy | What to keep or write |
| --- | --- | --- |
| `babaan-side-test.mjs` | `oldRightOfLine`, `oldSignedArea2`, `oldHintuansAlong`, `oldTravelLine`, `oldBabaanFeatures` (the four `step 8` tests) | Keep the real rule: a line's two directions cut a box into two halves that make the box (`halvesMakeBox`). Check it on the seeded made-up lines and once over the committed map. Keep a small case each for ties on one segment, stations, terminals and a box with no area. |
| `pass-stretches-test.mjs` | `oldFeatures` (`step 16 (a): the stretches kept per direction…`) | Keep the next test, which holds the caching: same input, same array; new line or boxes, worked out anew. Move the "no line yet has none" assertion into it. |
| `chevrons-test.mjs` | `oldMeasure` (both `step 16 (d)` tests) | One small line with its lengths and bearings written out. Keep the assertions that `covered` is fresh at each call and the measures are kept. |
| `framing-test.mjs` | `oldBox` | The written-out boxes already in the same tests. |
| `basemap-host-test.mjs` | `legacyMeta`, `legacyTiles` | The same URL list, each with its expected answer written beside it. |

**A slow, simple version used as a reference: keep it, but on small input.** It is a fair way to check fast code, as long as it states the rule and is not a paste of old code.

| File | Reference | Change |
| --- | --- | --- |
| `pass-index-test.mjs` (5.5 s) | `slowTouch`, `slowNear` | Compare over seeded made-up lines and boxes instead of every pair in the map. |
| `pass-stretches-test.mjs` (2.7 s) | `slowStretches` | The same. |
| `line-index-test.mjs` | `slowRuns` | The same; the made-up cases at the end of the file are the model. |
| `landmark-search-test.mjs` (3.5 s) | `isParaPlaceByLoop` | A dozen made-up landmarks and places, some just inside 250 m and some just outside. |

If the made-up input misses something the real map caught, keep that one real case, named by what makes it special. The seeded generator in `babaan-side-test.mjs` can be shared from `tests/unit/fixtures/`.

## Also here

- Titles say the rule, not the project step: no `step 8:`, `step 13:`, `step 16 (a):` or `T:` in the files you touch.
- Move imports from the middle of a file to its top.

## Done when

- [x] No `old…` or `legacy…` copy of app code is left in `tests/unit/`. `olderTampered`, `beforeBoxes` and the like are test data, not copies. Copies under other names are left in four files: `dot-gaze-test.mjs` and `layer-switch-test.mjs` (`before`; ticket 03), and `map-sources-test.mjs` (`routesBefore`, `hotspotsBefore`; after the paused #1517) and `direction-row-name-test.mjs` (`before`), both ticket 06.
- [x] For each file, a deliberate mistake in the source still fails a test. Say in the pull request which mistake you tried.
