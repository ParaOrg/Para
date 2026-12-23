# Station entry points, and a bound on a hotspot's box

Written 2026-12-22. The owner approved the feature, all of it before launch. The decisions are in [ADR 0021](../../docs/adr/0021-a-box-can-say-its-bound-and-a-station-marks-its-entrances.md); the words are in `CONTEXT.md` (Bound, Entry point, Stops at, Babaan side). This page says how it is built.

## In short

- **Entry points** are rows of their own, keyed to the station's box, saved through the hotspot's existing draft.
- **A box's bound** is one nullable column on `stop`.
- **The studio works out the bound**, from the line's shape, when it writes the links (`route_stop`). The public page reads the links: a box with a bound that a direction isn't linked to is skipped. It asks the line only at which pass a direction stops, and of terminals, whose links are ticks.
- **The published index stays shape 6**, with two optional fields.
- **Order:** the migration, the code on `staging`, a release to `main`, one publish, then real bounds. Entry points can be entered earlier, from staging's studio.

## Decided (the owner)

1. Train and ferry station boxes take no bound, an MRT-7 station's neither. One box serves both ways; their entrances carry it.
2. With a train's trip open, its entrances show from about where footbridges appear (zoom 15); with none open, at street zoom (`STREET_DETAIL_ZOOM`).
3. "Entrance" on the public map, "Entry point" in the studio.
4. No entrance names for launch.

## Facts this rests on

- The app reads `public/data/index.v6.json`. It has 241 hotspots: 178 road boxes (161 hintuans, 17 terminals) and 63 stations: LRT-1 25, LRT-2 13, MRT-3 13, PRFS 12.
- MRT-7's stations are plain hintuans with no `line`, so they get no entry points until that line runs. No EDSA Carousel station is published today.
- LRT-1 between Balintawak and Fernando Poe Jr. runs due east, so a train's bound comes from its line's ends (`railBound`), never the compass.

## a. Data

**Entry points: table `public.stop_entry_point`**

| Field | Meaning |
| --- | --- |
| `stop_id` | The station's box; removed with it |
| `position` | 1, 2, 3…; the key with `stop_id`, so a republish keeps the order |
| `bound` | Northbound, Southbound, Eastbound, Westbound or Both |
| `point` | A GeoJSON point, as `stop.point` |

A row belongs to the box, not a route (both directions share the station), and is not a JSON column on `stop`, so the database can check each. LRT-1 and MRT-3 take North, South or Both; LRT-2 East, West or Both; PRFS Both only; any other box none.

**Box bound: `stop.bound`**, null by default. Refused on LRT, MRT and ferry boxes; allowed on every road box and on Carousel stations. The studio offers it on hintuans and Carousel stations alone: not on a terminal, whose links are ticks, nor on an MRT-7 station, which has no line in the database yet and is told by its import's note.

**Row-level security:** the read pair `stop` has (anyone reads approved, editors read all). No write grants: only `private.apply_draft` writes.

**A missing key means "leave as is".** An older studio sends drafts without the new keys, and staging and production share one live database; without this, its save would wipe them.

**What must carry the new data**

| Behaviour | What it needs |
| --- | --- |
| Draft, publish, conflict check | Both fields in the hotspot draft's payload. A hotspot's publish always updates its `stop` row, so its revision moves |
| Reopening a draft | `hotspot-to-edit.ts` and `draft-reads.ts` (`hotspotDraftBase`) read both. `hotspotToEdit` doesn't read `line` back from a draft either |
| Unpublish and put back | `private.payload_of`; the rows stay while a box is taken down |
| Keep my draft after a conflict | `public.refresh_draft_base` compares the bound |
| Undo and redo | The drawing's `Snapshot` (`drawing/history.ts`) gains entry points |
| Drawing kept on the device | An optional key in `para.draft.v1` (`drawing/draft.ts`) |
| Delete | A take-down keeps the rows; a real delete cascades |
| Weekly backup | `private.grant_backup_reader` lists tables by name, so the new one is added |

## b. Which way a direction goes past a box

The rule is ADR 0021's, in `src/features/routes/geo/box-bound.ts` and `src/features/routes/model/bound-rule.ts`. `boundOfStep` won't do: it picks the larger compass part, so a road running east-north-east would be neither Northbound nor Southbound.

**How readers learn of it.** Once the links are loaded, each box with a bound knows the directions linked to it. One small test, `skipsBox(hotspot, direction)`, is true when the box has a bound, the direction isn't linked to it, and it isn't the direction's own start or end. No per-direction field in the file: the links already say it. A terminal off a loop is judged by the line instead, its links being an editor's ticks. `stopPasses`, beside it, gives the passes a direction stops at, so a line that passes a box both ways is cut at the one going the box's way.

| Reader | Effect | Work |
| --- | --- | --- |
| Stops, trip timeline, signboard | No row | None: they read links |
| Ride start and end, distance, fare | Can't be picked there; other rides unchanged | `stopPasses` in `ride.ts`, `row-run.ts`, `end-boxes.ts` (the studio's drawn line too, `drawn-timeline.ts`), `one-ride-passes.ts` |
| Green stretch, babaan side | Not drawn there | `skipsBox` in `line-pass.ts`, `babaan-sides.ts` |
| Routes near, hintuan card, place card | The box lists only its own way; SWITCH already moves to the other box of the place | None |
| Go here | Won't board or get off there that way; uses the other box if there is one | None |
| Search | The box is still found; its routes are one way | None |
| Routes that stop anywhere | Can still be flagged down along the line | None |
| Beside stops (ADR 0013) | The bound applies to them too | `stops-along.ts` |
| Studio preview, nightly map check | The same rule, or every skipped box warns "passes but is not linked" | `hotspots-geometry.ts`, `check-map-data.mjs` |

**Known gap:** on a line that passes a bounded box both ways, the green shows on both passes. The studio does not warn of it (left out of ticket 07, as the cut order below allows): the real case looked at, Cubao → Remedios at Welcom Rotonda, stops at its right pass.

**Existing routes pick up a new bound when the hotspot is published, but its own route list (`linksThrough`) is not all that changes.** A direction that skips the box may now be owed a link at another box of the same place, beside its line, so that save must rewrite the links of the place's other boxes too, or the direction loses the place. On today's map with a Northbound bound: Philcoa on five directions, Malaria on two, Fairview Center Mall on one (ticket 06 names them). It is the same when a bound is changed or taken off.

A route draft open then gets the usual conflict; if its editor keeps the draft, the old link returns, and the nightly check must warn "linked to a box bound the other way".

## c. The published map

- On a stop's row, only when present: `"bound":"Northbound"` and `"entry_points":[{"bound":"Both","at":[121.05,14.62]}]`. Every other row stays byte for byte the same.
- The reader is tolerant (`z.catch`), so a bad value never refuses the map.
- Shapes 2 to 5 have both fields removed.
- `PASS_RULE` stays 1: only a direction that skips a box gets a new key.
- Size, estimated with made-up points: four entrances at each of 63 stations adds 2.5 kB gzipped; a bound on every road box 0.3 kB.

**Release order**

1. The owner applies the migration. Nothing visible changes.
2. The reader, publish, studio and map check merge to `staging`. The publish names the new column and table, so it never runs before step 1.
3. Editors may start on entry points from staging's studio.
4. Release `staging` to `main`, outside the freezes in [commuter-search](../commuter-search/README.md).
5. Run one publish from `main`. Until then its nightly publish copies files without the new fields over staging's.
6. Only now set real bounds: a studio from before the rule would bring the wrong direction back.

## d. The studio

Entry points show when an existing LRT, MRT or ferry station is opened with Edit.

| Task | Mouse or finger | Keyboard |
| --- | --- | --- |
| Add | "Add entry point", then tap the map; until then taps add no corners; Escape cancels | Enter on the button puts it at the station's middle, focused |
| Move | Drag its icon | Arrow keys 1 m, with Shift 10 m |
| Set its bound | Choose on its row; only that line's bounds; a ferry's says Both | Arrow keys in the choice |
| Delete | Delete on its row | Delete on the focused icon or row; focus moves to the next row |
| Undo and redo | The toolbar's buttons | Ctrl+Z and Ctrl+Shift+Z, one history with the corners |
| Set a box's bound | One choice: None, Northbound, Southbound, Eastbound, Westbound; hidden on terminals and on train, ferry and MRT-7 stations | Arrow keys |

Each entry point is a real button on the map with a spoken name, and moves are announced ("Northbound entry point, 42 m from the station").

**How mistakes are caught**

| Mistake | What happens |
| --- | --- |
| A bound no line matches | Warning: "No saved route goes Northbound past this box." |
| The wrong bound | The panel lists who stops, and under it "Skipped, going the other way" |
| A place is lost: a direction skips the box, and no other box of the place is its stop | Warning: "With this bound, 3 directions don't stop at Lagro." |
| Direction unclear | "Which way these go past this box is unclear, so they still stop.", and which they are |
| A route starts or ends here going the other way | "These start or end here, so they still stop.", and which they are |
| A line passes the box both ways | Nothing: left out, see the known gap above |
| An entrance far from its station | Warning past 150 m from the box's edge, refused past 400 m (station boxes are 71 to 241 m corner to corner) |
| No entrance for one bound | Warning: "No entry point for Southbound" |
| Two entrances within 5 m with one bound | Warning |

The nightly map check repeats the lasting ones.

## e. The public map

One icon layer, `entry-points-icon`, on its own source, loaded as footbridges are (`use-footbridges.ts`). It takes no taps, and icons may overlap, so an entrance is never silently missing.

| State | What shows | From zoom |
| --- | --- | --- |
| No trip open | Every station's entrances | `STREET_DETAIL_ZOOM`, 16.21 |
| Train trip open | That line's, for `railBound(trip)` plus Both | 15 |
| Ferry trip, or a train whose bound can't be read | All of that line's | 15 |
| Jeep or bus trip open | None: the map lights only the trip | – |

**As text too**, since the canvas can't be read aloud: "Northbound entrance, about 60 m north-east of the middle of the station", on the trip card for the stations picked and on the place card. The icon differs by more than colour.

**Budgets.** The layer, icons and text are lazy chunks, and their files join `vite.config.ts`'s exclusion list. Only the fields and `skipsBox` land in the `shared` chunk. No new MapLibre export: it would rename the chunk every returning phone holds. If CI shows a budget broken, ask the owner; don't raise it.

## f. The owner designs first, in Figma

1. The entrance icon: one bound, and Both, for trains; the ferry's; how the bound shows without colour alone; sizes at zoom 15, 16 and 18; on Colour, Monochrome and satellite.
2. Beside a trip: the icons with the lit line, station dots, a picked station's pin and green stretches.
3. The entrance words on the trip card and the place card: visible rows, or for screen readers only.
4. The studio's entry points: the section with none, one and several; a row; the "tap the map" state; the icon at rest, focused, selected and dragged; the warnings.
5. The studio's box bound: the choice, the "Skipped" list and its warnings, and whether the box shows its bound on the studio's map.

## g. OpenStreetMap as a hint

The basemap's tiles already carry entrances (`src/features/routes/map/monochrome.ts` hides `subclass = subway_entrance`), so the studio could draw them faintly while a station is edited. They carry no Para bound, so an editor always sets it; never import them unchecked. The data is ODbL, as Para's published data is, with OpenStreetMap already credited. Editors must not copy positions from Google Maps or Street View.

## Tickets

| # | Ticket | Status | Blocked by |
| --- | --- | --- | --- |
| 01 | [The decision's records](issues/01-the-decision-records.md) | built | none |
| 02 | [The migration](issues/02-the-migration.md) | ready-for-agent | 01 |
| 03 | [The bound rule, pure](issues/03-the-bound-rule.md) | built | none |
| 04 | [The fields in the file, and readers skip](issues/04-fields-and-readers.md) | built | 03 |
| 05 | [Publish and map check](issues/05-publish-and-map-check.md) | ready-for-agent | 02 applied, 04 |
| 06 | [Studio save and drafts](issues/06-studio-save-and-drafts.md) | ready-for-agent | 02 applied, 03, 04 |
| 07 | [Studio: the box's bound](issues/07-studio-box-bound.md) | built, `claude/studio-box-bound` | 06; the design |
| 08 | [Studio: the entry point editor](issues/08-studio-entry-points.md) | built, `claude/studio-entry-points` | 06, 07; the design |
| 09 | [Public map: the entrances](issues/09-public-map-entrances.md) | needs-info | 04; the design |
| 10 | [Entrance words on the cards](issues/10-entrance-words.md) | needs-info | 04; commuter search 08; Go here 11; the design |
| 11 | [OpenStreetMap hints in the studio](issues/11-openstreetmap-hints.md) | needs-info | 08; the design |
| 12 | [Editors mark the stations, then set bounds](issues/12-mark-the-stations.md) | ready-for-human | 05, 08; bounds also need the release and a publish |

If it runs long, cut in this order: 11; the "both ways" and "within 5 m" warnings; dragging (keep tap-to-place and the arrow keys); bounds on Carousel stations. Never 10's text for screen readers, nor the "Skipped" list, which is how a wrong bound is seen.
