# Route lines by mode

Status: in progress. The owner approved the design and every recommendation on 2026-12-15. 01 is merged (#1499); 02 is open as #1517, with fixed lanes. On 2026-12-16 the owner changed the lanes to packed and chose how to build it (below); packing is built on `claude/route-lines-packed`, stacked on #1517.

The owner's idea (15 Dec 2026): "Instead of showing only the violet route line, what if multiple lines instead that correspond to its transport mode colour? If that transport mode is not on the route line, don't show it." On the resting public map, a road that carries jeeps and buses shows a blue stripe and an orange stripe side by side, like a transit map's parallel lines. It shows only the modes that run on that stretch. Words as in `CONTEXT.md`: a **stripe** is one road mode's line on a road, and its **lane** is where it sits across the road.

## Design

Figma `MGPQFPjemLbzjNqAI5Ny4D`, page "Proposal: Route lines by mode" (`5178:2964`): <https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para?node-id=5178-2964>. The four zoom columns, the notes column (rules, build note, questions), the three options, the corridor cross-sections and the accessibility blocks.

### The approved decisions, as approved

- Option C "middle path" with B's fixed lanes (jeep in the centre lane): below z15 the public map keeps today's single pale-violet resting line; from z15 each road shows a stripe per road mode that runs on it (jeep, bus, EDSA Carousel, UV Express, E-Jeep), in fixed lanes; turning on a mode filter chip colours that mode's lines at every zoom; a picked card fades everything else to 25%; an open trip hides everything else.
- Trains (LRT-1, LRT-2, MRT-3) and the ferry get no stripes; they keep their own track lines.
- City zoom keeps one violet line. The studio map is unchanged for now.
- UV Express and E-Jeep stripes get a neutral-800 casing; the Carousel stripe a white dash.
- Build note: the public page's JS is at its 416 kB gz budget, so the work belongs in the published data and the map style, not new client code. MapLibre's line-offset is measured along each line's own drawing direction, so resting lines must be published in one agreed direction (else a route's two directions land on opposite sides).

### The rules, from the notes column ("Rules (proposed)", approved with the rest)

| Rule | Value |
| --- | --- |
| Lanes, centre out | jeep 0 · UV Express +1 · bus −1 · E-Jeep +2 · EDSA Carousel −2 (in stripe widths) |
| Stripe width | 2.5 px at z15, 3.5 px at z16, 5 px at z18; no gap between stripes |
| Below z15 | one line in Map/RouteLine/surface-default, as today; the stripes fade in across z14.5–z15 |
| Casing | UV Express and E-Jeep: 1 px of Map/RouteLine/casing (neutral-800) each side; the others none |
| EDSA Carousel | red/800 (Card/Red/Red-surface in code) with a thin white dash down its middle. In the legend the dash is 4 px on a 10 px stripe, dashes 16 on, 20 off |
| Mode filter on | lines of that mode in its colour at every zoom, the others at 25% |
| Picked card | the other stripes at 25% |
| Open trip | the other stripes hidden |
| Most stripes | five road stripes (12.5 px at z15); no merge rule |

## Decision, 2026-12-16: packed, not fixed lanes

The owner, after trying 02's preview at North Fairview: "pack the stripes towards the centre". On a road where only some modes run, their stripes sit side by side around the road's centre, with no empty lanes: an E-Jeep beside a bus sits right next to it. The order across the road stays Carousel, bus, jeep, UV Express, E-Jeep, each times its direction's lane side. The same day the owner asked for each stripe to be 11/10 as wide (2.75, 3.85 and 5.5 px at z15, 16 and 18), with a gap of basemap between neighbours (0.9, 1.25 and 1.8 px). UV Express's and E-Jeep's casing stays 1 px each side, outside the stripe.

What packing needs: MapLibre's `line-offset` is one value per feature, so a stripe's place across the road can't change along a line. Packed, a direction's place depends on which modes share each stretch of its road, so each direction must be cut where that set of modes changes, and each piece offset by its place in the set. Ticket 01's publish works out metres per pair of directions (`shared-stretches.mjs`), not the stretches themselves. One offset per direction would overlap two modes wherever a route's companions change along it.

| Way | What it is | Cost | Risk |
| --- | --- | --- | --- |
| A. Stretch breaks in the line files (recommended; chosen) | The publish cuts each road direction's full line into stretches by the set of modes running with it (from `shared-stretches.mjs`'s 10 m pieces and grid, runs of 100 m or more), and writes each break, with its packed place, into that direction's line file. The map already reads the line file from z15; the stripes' chunk cuts the line at the breaks into a source of its own. | Publish: about 150–250 lines and tests. Line-file schema: one optional field. Map: a source and a cutter in the stripes' chunk; taps measured to the pieces. About a day. | A feed into the stripes' source without growing `use-saved-routes.ts` (held at its length). Main's publish overwrites staging's data until the release, as with 01. |
| B. Cut on the phone | The stripes' chunk works out the stretches from the full lines on screen, as the publish does. | No publish change; about 3–5 kB gz more in the lazy chunk. | Work on the phone at each arrival of lines, and a second copy of the shared-stretches rule. |
| C. One place per direction | The publish gives each direction one packed place, from the companions it shares the most road with. | Small. | Wrong wherever companions change: modes overlap and hide each other. Not recommended. |

### The owner's choices, 2026-12-16

1. **Way A.** The publish cuts each road direction's full line into stretches by the set of road modes running alongside it, and writes each break with its packed place into that direction's line file. The phone does no stretch computation.
2. **A step, not a slide.** Where the set of modes changes, the stripe steps sideways at that point.
3. **100 m.** A shared run shorter than 100 m is ignored: the packing before it carries on through it, so stripes don't jiggle at corners.
4. **One stripe per mode,** as before: ten jeeps on Commonwealth draw one jeep stripe.
5. **The order across the road stays** Carousel, bus, jeep, UV Express, E-Jeep, each times its direction's lane side, packed with no empty lane and centred on the road. Widths 2.75/3.85/5.5 px at z15/16/18, gaps 0.9/1.25/1.8 px; UV Express's and E-Jeep's casing stays. Trains and the ferry still get no stripe, and nothing changes below z15.

### How packing is built

- **The publish** (`scripts/publish/stripe-breaks.mjs`): each road direction's line is read in `shared-stretches.mjs`'s 10 m pieces, and each piece gets its place: the set of lanes alongside (within 12 m, heading within 30°, either way), one bit a lane from the road's left (Carousel 1, bus 2, jeep 4, UV Express 8, E-Jeep 16), times the side it is read from. Every line on a road must draw the same set, or two stripes of one mode, or one over another, show; "within 12 m of me" alone doesn't give that on a wide road, where a line in the middle is near both edges and the edges aren't near each other. So each piece is linked, both ways, to the nearest piece of every line alongside it, and its set takes in its links' sets until none grows. Two lines alongside each other for under 100 m (counted across gaps under 100 m) aren't linked: that is the 100 m rule. Then a run of one set under 100 m left on a line, where it leaves one road and joins another, takes the set before it, shortest first, and the sets are spread once more, so a stretch one line smoothed away comes back where a line beside it keeps it. After that last spread every two linked pieces draw one set, which is what the 100 m rule gives way to where the two disagree. An off-centre direction reads from its own lane side. A jeep has none, so it reads from the sides of the other modes beside it, piece by piece, turned where they run the other way; that lands it across from them, and where its companions change to ones on the other side, it changes side with them, within one set. A change of side under 100 m is smoothed away, as a set's is. (Giving jeeps lane sides too, by the union–find, left 5.4% of shared metres split, against 2.0% without them, nearly all jeep against jeep, so they stay out of it.) A set of one is read from +1.
- **The line file** (`line-file.mjs`): `stripes`, last, a list of `[at, place]`: `at` is where the stretch starts, the index of the line's point before it plus the share of the way to the next, to a thousandth. Every road direction has one, a direction alone its whole way `[[0, bit]]`. The reader (`line-file-schema.ts`, `fetch-line.ts`) parses it with Zod and keeps it under the line object (`model/stripe-breaks.ts`), as the orange stretches are kept. No new schema: an app from before ignores it.
- **Measured** on the data of 2026-12-16 (69 line files, 4,057 km of a piece beside another line's, each line counting its own): lines on one road draw different sets for 0 m on the link graph the publish uses. A checker over the written breaks alone finds 10.0 km (0.25%), all of it in runs under 100 m (the longest 66 m): the short contacts the 100 m rule ignores, and 1.6 km of single pieces where a step's place rounds. No two lines disagree for 150 m or more (182 pairs did before the links were spread). The publish logs the unlinked lines' figure: 8.5 km, the longest 66 m. A jeep read from the side opposite companions that all agree: 387 m, the longest 75 m (3.05 km and 760 m when a jeep kept one side for a whole set). 287 steps, 3,906 bytes of `stripes` over 61 files. The publish logs the disagreement, and the side split below, next to the lane sides' split.
- **The map** (the stripes' lazy chunk): `stripe-source.ts` keeps a GeoJSON source of its own, `mode-stripes`. Each road direction's line, as drawn (its overview, then its full line once read), is cut at its breaks into pieces (`stripe-pieces.ts`, as features by `stripe-features.ts`), and each piece carries its offset at z15, 16 and 18 (`packing.ts`), which the stripe layers read through one expression, so they keep one GL program. A line's arrival patches its own pieces (`updateData`), not the whole source. A line with no breaks (its overview, or a file from main's publish before this is released) keeps its fixed lane.
- **Taps** (`clearly-nearest.ts`): the wide hit layer is unchanged (no packed set reaches past the fixed lanes' wider side), and a tap is measured to the pieces as drawn, for the directions the stripes draw (facing); a direction lit but not facing is drawn by the lit layers on its own line, and measured there. Only the part of a piece within 100 px of the tap is projected. Packed neighbours sit about 4–9 px apart, centre to centre, under the 10 px a tap needs to pick one route, so a tap between two packed stripes lists both; one on a stripe alone, or on the outside of a set, picks its route.
- **What packing can't know:** the publish packs every direction on a road, and the idle map draws one direction of each route, by the commuter's place. Where a route's other direction runs a parallel street, and the map draws that one, its mode's place stays packed in, empty. So does a mode the filter hides, until ticket 04 makes the filter colour instead of hiding.
- **Where the lane sides split, so do the stripes.** Where ticket 01's lane sides can't agree (2.1% of the bus and E-Jeep lines' shared metres), two lines on a road read one set from opposite sides, so their stripes swap across the road there. A jeep has no side of its own: it takes its companions', the most links winning, and where its companions are split, so is it. Measured on the data of 2026-12-16: 34.4 km of linked pieces read one set from opposite sides, 23.5 km of it with a jeep on one side of the link. No code fix: a side for every jeep, by the union–find, split more (5.4% against 2.0%). The publish logs both figures.

## What the code does today

- **The published map** (`scripts/publish/publish-map.mjs` → `assemble.mjs` → `shapes.mjs`): every direction is its own row in the index (`public/data/index.v6.json`), drawn from its 5 m overview, and has its own line file (`public/data/lines/<id>.json`) with the full line. Nothing works out which routes share a road. Adding a field to a row is not a new shape (`src/features/routes/published/map-file.ts`).
- **The resting lines** (`src/features/routes/map/saved-routes-layers.ts`, `rail-rest-layers.ts`): one source, `saved-routes`. Every road route rests in one layer, `saved-routes-line`, in `ROUTES_LINE_COLOUR` (Map/RouteLine/surface-default), width `roadWidth(0)` (`line-style.ts`). Each train rests in its own pale layer (`RAIL_AT_REST`). The ferry and the EDSA Carousel rest in the violet with the road routes. Each feature carries `id`, `routeId`, `mode` and `line` (`saved-routes-data.ts`).
- **One direction per route at rest.** The public map's idle map draws one direction of each route, the way round its list shows it (`restingDirections` in `model/compass-way.ts`, set as a filter by `useFacingRoutes` in `map/resting-map.ts`). Which one depends on where the commuter is, and Vice Versa turns them all (CONTEXT.md, Way round).
- **From z15 the resting lines are full lines** (`FULL_LINES_FROM` in `use-saved-routes.ts`): the directions on screen get their line files, patched into the source by `updateData`.
- **The mode filter hides.** `useFacingRoutes` keeps only the directions that pass the picks (`passesModePicks`, `model/mode-filter.ts`), on the resting layers and the tap target. `tests/e2e/commuter-test.mjs` checks the map "draws that kind alone".
- **A picked card and an open trip** draw their routes again on top, in the card's colour (`LIVERY_LINE`, `livery-line.ts`; `useLitLineColour`, `use-card-stack.ts`), on the neutral-800 casing. The resting lines stay as they are: "nothing fades (the owner's call)" (`lighting.ts`).
- **Shared with the studio and the contributor page:** `addSavedRoutes`, `RESTING_LAYERS` and `RESTING_FILTER` are used by the studio too, and `RESTING_FILTER` by the contributor page (`features/contribute/map/published-routes.ts`).
- **Today's data:** 75 directions; road ones are 55 jeepney, 8 bus and 4 E-Jeep. No UV Express, P2P or EDSA Carousel route is published yet, so those lanes can only be checked on fixtures for now.

## What the code changes in the design's assumptions

1. **"Publish each resting line in one agreed direction" can't be done as written. Each direction gets a lane side instead.** The same line, in its own direction, also draws the lit line, its chevrons, the ride and the babaan sides, so it can't be reversed. At rest the map draws one direction per route, chosen by the commuter's place, so the drawing direction of a road's lines changes as the commuter moves or presses Vice Versa. The fix is in the data: the publish gives each off-centre direction a **lane side** (+1 or −1). The style multiplies the lane's offset by it; packed, the publish reads each stretch's set from it. A route's two directions get opposite sides, so either one lands its stripe on the same side of the road. Different routes that share a stretch agree as well, across modes, since a bus at −1 and a UV Express at +1 must not swap. Measured on today's data (`index.v6.json`, the 11 bus and E-Jeep directions, about 243 km of shared stretches): the publish works out the sides from the stretches the directions share, which leaves 2.1% of shared metres split. Giving each line a side by its ends alone (north, or east on an east–west line) leaves 4.2% split. Jeeps sit in the centre lane and need no side of their own; packed, they take their companions' (How packing is built).
2. **The mode filter changes behaviour, not only colour.** Today a narrowed filter hides the other kinds on the map. The approved design shows them at 25%. The route list keeps filtering as today.
3. **Fading is new.** The design's 25% for a picked card replaces the earlier "nothing fades" call for the resting layers (`lighting.ts`). The lit layers keep their on/off switch.
4. **The stripes are the public map's alone.** The studio and the contributor page share the resting layers' code, so the stripes are added by public-only code and never put in `RESTING_LAYERS`. The studio's hiding filter loops over that list, and a filter on a layer the studio doesn't have is a MapLibre error.
5. **The ferry has no track line of its own today.** It rests in the violet. "Keep their own track lines" is read as: from z15 the ferry keeps today's violet line, the only one left violet (question 2).

## Sequencing

Five tickets, one pull request each, in order. Each is a vertical slice that ships on its own.

| # | Ticket | What a commuter sees when it lands | Status |
| --- | --- | --- | --- |
| 01 | [Lane sides in the published map](issues/01-lane-sides.md) | Nothing: the data and its reader | ready-for-agent |
| 02 | [Stripes from z15](issues/02-stripes-from-z15.md) | From z15 the road routes as stripes in their lanes | blocked by 01 |
| 03 | [A picked card fades the rest, an open trip hides it](issues/03-picked-card-and-trip.md) | The picked route wins over a coloured map | blocked by 02 |
| 04 | [The mode filter colours instead of hiding](issues/04-filter-colours.md) | A filter paints its kind and fades the rest, at every zoom | blocked by 03 |
| 05 | [The legend and the screen-reader summary](issues/05-legend-and-summary.md) | A small legend at z15; the modes per road in words | blocked by 04 and the owner's design |

01 touches the publish and the data, so it runs on Opus (`docs/agents/how-we-work.md`). 02 to 04 are map-style work on Opus too. Every one is a medium change: `npm run check` before pushing, and the commuter suite on CI.

## Risks

- **The size budget.** MapLibre, React and the shared code must stay under 416 kB gzipped together (`scripts/checks/build-weight.mjs`, `SHARED_MAX_GZ_KB`). It measured 415.7 kB in the 2026-12-15c release, so about 0.3 kB is left. New code goes in public-only modules, which the build keeps out of `shared` (a module joins `shared` when two chunks import it, `vite.config.ts`). The stripes are only needed from z15, so they can go in a lazy chunk loaded at the first idle, as the dressings are (`dressings-loader.ts`). Each PR states the build's weight line.
- **Long files.** `src/app/public-map/public-map-app.tsx` (342 of 343), `saved-routes-layers.ts` (176 of 176) and `use-saved-routes.ts` (400 of 400) are held to their lengths (`scripts/checks/long-files-baseline.json`). New code goes in new files. The public map's wiring goes through `useFacingRoutes` (`resting-map.ts`, public-only), which the page already calls.
- **Line-offset and the lane side.** A missing or wrong side puts a stripe on the wrong side of its road. Where routes can't agree (2.1% of shared metres today), the publish names the stretches in the data report. The map reads a missing side as +1, so data without it still draws.
- **Main's publish overwrites staging's data.** The scheduled publish runs `main`'s code and copies `public/data` into `staging`. Until 01 is released, staging's index loses `lane_side` at each publish. So the data check only warns about a missing side, and 01 should reach `main` soon after it lands.
- **Frame rate.** Today there is one resting road layer. The stripes add five, plus two casings and a dash. MapLibre compiles their GL programs the first time it draws them (the data-driven offset and the dash are new ones). The phone-speed measurement (`scripts/research/phone-speed-parts.mjs`) runs before 02 merges. The warm-up compiles the new programs at idle (`warm-programs.ts`).
- **Re-layout on a filter change.** Colouring by kind changes data-driven paint, and MapLibre then lays the source out again. Today's filter change already does this through `setFilter`, so it costs nothing new. A card pick or a trip uses a layer-wide opacity (`line-layer-opacity`), which costs no re-layout. Taps must stay free of it (`lighting.ts`).

## Questions for the owner

Sent in one batch. Each has a recommendation, which the tickets follow until answered.

1. **P2P's and the tricycle's lanes.** Recommended: by the colour each wears today (`liveries.ts`). P2P goes in the UV Express lane, cased, and the tricycle in the jeep lane.
2. **The ferry from z15.** Recommended: today's violet line, its own way, unchanged. Alternative: its pale, Map/Ferry/surface-pale, as the trains have theirs.
3. **Do the trains' and the ferry's lines fade behind a picked card, and hide behind an open trip?** Recommended: yes, "everything else", as Citymapper's trip hides every other line. The trip's own line is drawn lit over them.
4. **What counts as a picked card?** Recommended: whenever the lit routes wear a card's colour with no trip open. That is a RouteCard picked in a list or a hotspot's card, or a list's only card. A list of several with none picked stays in the blue, with nothing faded.
5. **Under a narrowed filter, can a faded line be tapped?** Recommended: no, as today, where a tap finds only the kinds picked and what is lit.
6. **The casing's colour.** The notes say Map/RouteLine/casing (neutral-800, #262626). The Figma vectors are bound to color/neutral/12 (#1e1e1e). Recommended: Map/RouteLine/casing, the rim the lit lines wear.
7. **The Carousel's dash colour.** The Figma binds color/white. The map has no white for a route line (Map/RouteLine/Arrow/Rest is the chevrons'). Recommended: a Figma variable for it, mirrored in `map-colours.ts` before 02 builds the dash. Until then, the chevrons' white.
8. **Lit lines stay centred.** A picked bus route is drawn lit along the road's centre, as today, over its faded stripe in the bus lane. Recommended: keep it.

## Owner to design later

- The legend (ticket 05): its look, where it shows at z15 and from the layers button. The design's grey block lists only what it holds.
- The mode filter's look is unchanged ("the chips stay as they are").
