# Spike: walking along the streets from our own tiles

**Verdict: it works, with limits.** The phone can work out the short walk to a place to board along the real streets, using only the street lines already inside the map tiles Para serves. It is free, nothing leaves the phone, and it works offline wherever the map has been seen. On seven real walks in Manila it took the streets a sensible walker would take, including the footbridge over EDSA at Cubao. It costs a few hundredths of a second on a phone.

The limits: the map knows the middle of each street, not its sidewalks, fences or gates. So the walk may cross a wide road at any corner where the map shows a junction, even where a fence or a centre island stops people in real life, and it cannot use passages the map does not have (a parking lot, a mall walkway). Where it finds no walk, it falls back to today's straight line.

Nothing here is merged: this is a prototype and its tests, on the branch `claude/spike-street-walk`.

## What the walks look like

Each picture is one walk. Grey lines are the streets in our tiles, blue are bridges, orange are steps, pink are ways a walker may not use (motorways, train lines, ramps). The **orange dot** is where the walk starts, the **red dot** the place to board. The **dashed black line** is today's straight line; the **green line** is the walk along the streets.

| Walk | Straight line | Along the streets | Streets it takes | Would a walker go that way? |
| --- | --- | --- | --- | --- |
| Quiapo Church → Quezon Boulevard | 264 m | 308 m | P. Paterno St, Quezon Blvd | Yes |
| Quiapo Church → Rizal Avenue | 263 m | 317 m | Carriedo St, Rizal Ave | Yes, the usual walk to Carriedo station |
| Liwasang Bonifacio → Villegas St (Lawton) | 282 m | 305 m | Quezon Blvd, A. Villegas St | Yes; crosses a tile's edge without a break |
| Inside UST → España Boulevard | 339 m | 459 m | Osmeña, Gonzales, Tamayo Drives, España | Yes: out through the campus roads to the España gate side |
| Dapitan → A. H. Lacson Avenue | 205 m | 259 m | Piy Margal St, Lacson Ave | Yes |
| Port Area → Bonifacio Drive | 273 m | 519 m | 17th, A. C. Delgado, 18th, Railroad, 16th Streets | Plausible: the start is on a dead-end street, so the walk goes round the warehouse blocks. Someone on foot might cut through a yard the map does not show. Its last 27 m is a straight step from 16th Street to the place to board, which is on Bonifacio Drive, a trunk road the walk does not use |
| Across EDSA at Cubao | 325 m | 510 m | Pinatubo St, **Araneta–Cubao Footbridge**, EDSA's side road (mapped as a main road, not its main lanes), Central Ave, Gen. Araneta Ave | Yes: over the footbridge, not across EDSA's lanes |

![Quiapo Church to Rizal Avenue, by Carriedo](pictures/quiapo-church-to-rizal-ave.png)
![Across EDSA at Cubao, over the footbridge](pictures/cubao-across-edsa.png)

The other five are in [pictures/](pictures/).

With the footbridges taken out of the map on purpose, the Cubao walk finds no way across EDSA within reach and falls back to the straight line. At no point does it send anyone across EDSA's main lanes.

**With trunk roads never walked** (the owner's answer, below), the seven walks came out exactly the same: no walk falls back to the straight line, and every length is unchanged. None of them used a trunk road before either: at Cubao, EDSA's main lanes join no side street, and the walk was already over the footbridge; in Port Area the place to board is on Bonifacio Drive itself, and the walk reaches it by a short straight step from the nearest street that may be walked, as before. A walk to a place to board on a trunk road would fall back only if no other street came within 150 m of it, or if no other street joined the two ends; neither happened here.

## How it works, in short

1. **Read the streets the map already has.** The map tiles carry every road and footway as a line, with its kind (main road, side street, footway, steps), whether it is a bridge or a tunnel, and which level it is on.
2. **Keep the ones a person may walk.** Motorways (the Skyway, NLEX), trunk roads (EDSA's main lanes, Roxas Boulevard, Bonifacio Drive), train lines, car ramps and car underpasses are left out; footbridges over them are kept. Steps and flyovers are allowed but "cost" more, so the walk prefers the plain street beside them. One-way streets are ignored: they bind cars, not people. Roads closed to the public (a campus's, a gated village's) cost three times as much, so a walk only uses them to get out of the place it starts in.
3. **Join the streets where they meet.** This is the hard part, see "What we learned" below.
4. **Find the shortest walk** from where the list was measured to the place to board, along those joined streets (the same kind of search every map app uses).
5. **Fall back to the straight line** when there is no walk.

## What we learned

**The streets in the tiles do not join on their own.** To keep tiles small, the map's build drops corner points that lie on a straight line, and those are often exactly where a side street meets a main road. Two streets that cross may have no shared point at all. Measured on the seven walks, the streets as they come fall apart into 35–84 separate pieces, the largest holding only 27–53 % of the network; the Cubao walk found no way at all. After the prototype joins them (a side street's end that touches a road joins it there; two streets that cross at the same level join at the crossing; points within 1.5 m of each other become one corner), the largest piece holds 86–99 %, and every walk is found. The Quiapo walk drops from 388 m to 308 m once the corners are joined, because the shorter way through a junction becomes usable.

**Bridges and flyovers must not join what runs under them.** The joining above happens only between ways on the same level. A street that passes under a bridge, a flyover or a footbridge never meets it; only the bridge's own ends join the streets. The tests prove it with a made-up street under a bridge, and the Cubao walk proves it on the real map (the footbridge is on level 1, EDSA on the ground).

**Tiles repeat a strip of their neighbours.** Each tile carries 64 of its 4,096 grid steps (about 37 m at street zoom) of the tiles beside it, so a line near an edge arrives twice. The prototype cuts each line back to its own tile first, so the two halves meet exactly at the edge and nothing is counted twice. Only lines cut by a tile's edge are treated this way: a cut end does not count as a street's real end, so it cannot join a road on another level.

**Zoom matters.** At street zoom (14, the deepest our tiles go) the tiles hold footways, steps and footbridges. At zoom 13 most are gone (one set of steps in an area four times as big) and corners are simplified more: the Quiapo walk came out 396 m instead of 308 m. So the walk should be worked out only from zoom-14 tiles, and stay straight until they are there.

**Para's own footbridge file is not needed for this.** The footbridges are already in the tiles as footways. The file (`public/data/footbridges.v1.json`) can still tell the screen that a walk "goes over a footbridge", by matching the walk against it.

## What it costs

- **Time.** One whole walk (building the street network round it, then searching it) takes 5–10 ms on this PC (Node, AMD Ryzen 5 5600); the search alone is under 0.3 ms. A mid-range phone runs JavaScript about 4–6 times slower, so about 20–60 ms, once each time a route is opened. That is quick enough to do directly, without a background worker. The first run is slower (about 30 ms here) while the browser warms up.
- **Size of the network.** For the samples' boxes, 450–720 m across: 230–800 corners and 270–900 street pieces, depending on how dense the area is (Lawton, with its terminals and walkways, is the densest). A 600 m square at Quiapo: 382 corners, 445 pieces.
- **Download.** None. The tiles are already on the phone for the map.
- **App size.** About 9 KB more code, under 4 KB when compressed.
- **Dependencies.** None added. In the app, MapLibre hands over the streets already decoded. (The spike's own scripts read raw tiles with `@mapbox/vector-tile` and `pbf`, which come in with MapLibre; nothing in the app imports them.)

## When it gives the straight line

The walk says why it fell back, so the screen can choose what to show:

| Case | What happens |
| --- | --- |
| The tiles at street zoom are not loaded yet (offline and never seen, or the map is zoomed out) | `no-streets`: straight line. Work it out again once the map has its street-zoom tiles. |
| The start or the place to board is more than 150 m from any street (deep in a block, a park, the river) | `far-from-streets`: straight line. Within 150 m, the walk starts with a short straight step to the nearest street; that step costs 1.5 times a street metre, so the walk does not cut through blocks. A start inside a campus works (the UST walk). |
| No streets join the two within about 200 m round them (the place to board is across a highway with no footbridge or crossing in reach) | `no-path`: straight line. It never invents a crossing. |
| The only walk is more than three times the straight line (plus 100 m) | `detour`: straight line. Such a walk is more likely a gap in the map than the real way. |

## Limits

- **Sidewalks and crossings.** The tiles have the middle of each road. Manila's sidewalks are rarely mapped, so the walk is drawn down the middle of the road, and it may cross a wide road at any junction the map has, even where a fence or centre island forbids it (parts of Quezon Boulevard, Taft, España). Fences are not in the tiles at all.
- **Missing passages.** Parking lots, mall walkways and gates that are not mapped are not used (the Port Area walk).
- **Squares are walked round their edge.** A pedestrian area (Plaza Miranda) is a shape in the tiles; the walk goes round its edge rather than across it. Fixable later by adding straight lines across the shape.
- **The map is a month old.** The tiles are rebuilt monthly from OpenStreetMap, so a new footbridge or a closed street shows a month later. Better mapping in OpenStreetMap (sidewalks, crossings) makes walks better with no change to Para.
- **Big roads.** EDSA's main lanes, Roxas Boulevard and Bonifacio Drive are all "trunk" roads in the tiles; nothing tells them apart, so none is walked, sidewalk or not. A walk along Roxas Boulevard's own sidewalk takes a parallel street instead, or falls back to the straight line if there is none. A place to board on a trunk road is still reached, by a straight step from the nearest other street (up to 150 m).

## Recommended design for the real build

The parallel builder of "a route from you" (branch `claude/route-from-you`) already has the seam: `walkLine(start, board)` in `src/features/routes/model/walk-to-board.ts`, a straight line for now, called from `useFromYou` (`src/features/routes/map/use-from-you.ts`). `walkMinutes` already measures whatever line it gets, so a street walk gives the right minutes with no other change.

1. **The pure part, as in this spike**, in `src/features/routes/geo/`: `street-walk.ts` (`streetWalk(start, boardingPlace, ways) → { coordinates, metres, straightBecause }`) and its `walk-*.ts` helpers. No React, no MapLibre; Node tests on the committed tiles.
2. **The seam grows one argument:** `walkLine(start, board, ways: readonly WalkWay[] = [])` returns `streetWalk(start, board, ways).coordinates`. With no ways it is the straight line it is today, so the two builds can land in either order.
3. **Reading the streets, in `routes/map`** (the one place MapLibre lives): a small `walkWaysAround(map, start, board)` that calls `map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })`, keeps the features from zoom-14 tiles near the two points, and turns each into a `WalkWay` (its lines in lng/lat, its properties, and its tile from MapLibre's `_z`, `_x`, `_y`). It returns nothing until zoom-14 tiles cover both ends. Why not fetch and decode the tiles ourselves: MapLibre has already fetched and decoded them, works offline from the phone's tile cache, and fetching our own copy would mean a new dependency for the decoder.
4. **How it is drawn:** a walk along the streets as the walk line the route-from-you build already draws, its first step (from the commuter to the nearest street) and its last (from the street to the place to board) part of the same line. The straight-line fallback (`straightBecause` not null) as a lighter dotted line, a placeholder until the owner designs it.
5. **When to work it out:** as the route opens, draw the straight line (as today); when the map settles after its move to the walk (MapLibre's `idle`), read the streets and swap in the street walk once. Keep it for that start and place to board, so it is not redone on every render.
6. **Tests:** keep `tests/unit/street-walk-test.mjs` and its fixtures; add a browser check that an opened route's walk has more than two points at street zoom.

Measure on a real mid-range Android phone in the build (the time `querySourceFeatures` takes is not measured here).

## The owner's answers (2026-12-18)

1. **Big roads: never.** A walk never uses a trunk road (Roxas Boulevard, Bonifacio Drive, EDSA's lanes). When nothing else joins the two ends, the walk falls back to the straight line. Footbridges over them are still walked. The prototype now follows this rule; the seven walks did not change (see above).
2. **The straight-line fallback looks different:** a lighter dotted line than a walk along the streets. That look is a placeholder until the owner designs it.
3. **The first and last steps** (from the commuter to the nearest street, and from the street to the place to board) are drawn as part of the same walk line.

## The evidence, for developers

- **Prototype:** `src/features/routes/geo/street-walk.ts` (the entry point), `walk-ways.ts` (which ways are walkable, levels, costs), `walk-plane.ts` (metres, tile boxes, clipping), `walk-noding.ts` and `walk-segment-grid.ts` (joining corners and crossings), `walk-graph.ts` (the network), `walk-path.ts` and `walk-heap.ts` (A\*, the ends' approaches).
- **Tests:** `tests/unit/street-walk-test.mjs`: the joining rules on made-up streets (a side street ending mid-road, a crossing with no shared point, a street under a bridge, a tile edge with its buffer, one-way streets, motorways and trunk roads, each fallback) and the seven walks on real tiles, with the Cubao footbridge.
- **Fixtures:** `tests/unit/fixtures/street-walk/*.json.gz`, the `transportation` layer of four zoom-14 tiles (Lawton and Intramuros; Quiapo; España and UST; Cubao) from `tiles.para-commute.org` on 2026-12-18, gzipped JSON, 121 KB in all (the raw tiles were 2 MB, mostly buildings). They sit beside the other unit fixtures (`tests/unit/fixtures/`) rather than in a new `tests/fixtures/`, and are gzipped so Prettier leaves them alone. © OpenStreetMap contributors, ODbL.
- **Scripts in this folder** (run from the repo root; they need raw tiles, which are kept out of git): `make-fixtures.mjs` makes the fixtures; `try-walks.mjs` runs and times the walks, names their streets and draws the pictures; `try-noding.mjs` measures the joining; `try-failures.mjs` the fallbacks, zoom 13 and the timing split; `near.mjs` lists the streets near a point. Six requests were made to the tile server in all (four zoom-14 tiles, one zoom-13 tile, the health check).
- **Tile facts:** OpenMapTiles schema from Planetiler, zoom 14 the deepest, extent 4,096, buffer 64. The `transportation` layer's classes here: `motorway`, `trunk`, `primary`, `secondary`, `tertiary`, `minor`, `service`, `track`, `busway`, `path` (subclasses `footway`, `steps`, `pedestrian`, `path`, `cycleway`, `platform`, `corridor`), `pier`, `ferry`, `transit`, `bridge` (areas) and `*_construction`; attributes `brunnel`, `layer`, `access` (only ever `no`), `foot`, `ramp`, `indoor`, `oneway`. There is no `expressway` attribute, so EDSA's main lanes and Roxas Boulevard cannot be told apart.
