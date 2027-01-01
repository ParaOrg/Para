# Where Para's data comes from, and what licence binds it

Status: needs-info (the owner runs [counts.sql](counts.sql), then takes this to a lawyer)
Type: research
Written 2027-01-01, from the code on `staging` at `1f6cba64` and the map published 2026-12-30.

**This is not legal advice.** It is a map of facts for a lawyer to work from. It changes no licence, no data and no code. Nobody queried the live database for it. Where something is worked out and not stated in the repository, it says **Inferred**. Where the repository can't tell, it says **Unknown**.

## The short answer

1. **Most of the published map is made with OpenStreetMap (OSM) data.**
   - Road lines drawn with Snap are geometry returned by a router built on OSM's roads. The README already calls the data "a derivative of OpenStreetMap" (`README.md:218-220`).
   - 75 of the 247 published hotspots carry the OSM object they were made from in their own note: every train and ferry station, and 12 of MRT-7's 14 stations.
   - Landmarks, area boundaries, footbridges, terminals, streets, OSM routes and the map tiles are extracts of OSM.
2. **Some of it is probably Para's own, but the repository can't prove how much.** The candidates are the other 172 hotspots (no source noted; **Inferred:** placed by editors in the studio), stretches of line drawn by hand, hotspot names, which direction serves which hintuan, contributors' recordings, and the signboard drawings.
3. **No text we found asks contributors for a licence.** They agreed to uses (drawing routes, study, machine learning), not to terms about ownership or relicensing. Since consent version 4 no screen is shown at all. Editors have no written terms in the repository. `CONTRIBUTING.md:158` says there is no contributor agreement.
4. **No Google or Geoportal data was found in the repository.** Two things in the studio need a rule or a lawyer's look all the same: the search reads Google Maps links to move the camera, and editors are told to check lines against Esri's satellite pictures.
5. **The old Para app's 1,737 routes have no licence, no terms and no named source in the repository.** All 1,737 are already public in this repository, 1,734 of them in the studio's files.
6. **A licence already given can't be withdrawn from people who keep to it** (ODbL 9.1, 9.2). Whether Para could give it for the old app's routes is question 7.

## Words used here

- **ODbL:** the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), OSM's licence. Credit it, and share alike: a public database made from it must be under the ODbL too.
- **Derivative Database** (ODbL 1.0): a database based on another, including one made by extracting a substantial part of it. Share-alike applies.
- **Collective Database:** independent databases side by side. Share-alike covers only the OSM one (4.5a).
- **Produced Work:** a picture, text or similar made from a database, such as a map image. It needs a notice (4.3), and the database behind it must be offered (4.6).
- **OSMF guidelines:** how the OpenStreetMap Foundation reads its own licence. Its FAQ says they "carry no formal legal weight".

## 1. The inventory

"Licence today" is what the file or the README says now, not whether that is right.

### The published map (commuters see it)

| Dataset | What it holds | How it is made | Authors | Licence today | OSM? |
| --- | --- | --- | --- | --- | --- |
| **Index**, `public/data/index.v6.json`, and the older `index.json`, `index.v3.json` to `index.v5.json` | v6: 42 routes, 83 directions (73 with a line, 10 not drawn yet), 247 hotspots, 947 links, and one station's entrances. The older files hold the same or fewer | The nightly publish reads the database (`scripts/publish/`) and writes the licence in (`scripts/publish/shapes.mjs:7-10`) | Editors, OSM, perhaps contributors and the old app's community | ODbL, "Route data © Para contributors … Derived from OpenStreetMap" | **Mixed.** See 2.1 to 2.4 |
| **Line files**, `public/data/lines/` (73) | One direction's full line, and the stretches where it passes or runs beside a hotspot, worked out by Para's rules | The same publish, from `route_variant.shape` | The same | ODbL, through the README (the files carry no licence field) | **Mostly derived.** See 2.1, 2.2 |
| **Signboard pictures**, `public/data/signboards/` (39), R2 and the studio's bucket | SVG drawings | Words read off a photo of a real board, lettered with Cubao Free and Quiapo Free (both SIL OFL 1.1), built in Figma (`scripts/signboards/README.md:7-30`) | Para. Who took the photos: **Unknown** | CC BY-NC-ND 4.0 (`public/data/signboards/LICENSE.md`) | **Independent** |
| **Jeepney fares**, `src/features/routes/model/fares.ts` | The fare rule | Typed from LTFRB's fare guides (`docs/research/ltfrb-jeepney-fares.md`) | LTFRB (government) | MIT, as code | Independent |
| **Rail fares**, `src/features/routes/model/rail-fares.ts` | LRT-1, LRT-2 and MRT-3 fares | Typed from the operators' tables (`docs/research/rail-fares.md`): LRTA and DOTr are government, LRMC is a private operator | LRTA, DOTr, LRMC | MIT, as code | Independent |
| **Travel speeds**, `src/features/routes/model/travel-speeds.ts:3-10` | Speed ranges by mode | "Para's own guesses, not measured" | Para | MIT, as code | Independent |

### Places and shapes around the map

| Dataset | What it holds | How it is made | Licence today | OSM? |
| --- | --- | --- | --- | --- |
| `areas/v1/` | 2,577 city, municipality and barangay outlines | `scripts/areas/build.sh`, from OSM's administrative boundaries | ODbL | **Extracted** |
| `landmarks.v1.json` | 18,610 landmarks | `scripts/landmarks/build.sh` | ODbL | **Extracted** |
| `map-landmarks.v1.json` | 263 landmarks named on the map | The same build | ODbL | **Extracted** |
| `footbridges.v1.json` | 574 footbridges | The same build | ODbL | **Extracted** |
| `terminals.v1.json` | 514 terminals mapped in OSM | The same build | ODbL | **Extracted** |
| `establishments/v1/` | Shops, banks and the like | The same build | ODbL | **Extracted** |
| `osm-routes/v1/` | 1,022 OSM route relations, studio only | `scripts/osm-routes/` | ODbL | **Extracted** |
| `search/v1/osm.json`, `search/v1/streets/` | The studio's and place search's index | `scripts/search/` | ODbL | **Extracted** |
| `overture/v1/` | Places from Overture Maps, drawn on the map | `scripts/overture/` | CDLA-Permissive-2.0, Apache-2.0 and CC0, by row | **Not OSM data, but filtered with it.** See 2.5 |
| `search/v1/overture.json` | Places from Overture Maps, for the studio's search | `scripts/search/pull-search.py:1-4`, "no OSM dedupe" | The same | **Independent** |
| `old-para-routes/v1/` and its source, `scripts/old-para-routes/old-para-routes.v1.json` | The old Para app's 1,737 community routes | Taken once from the owner's backup | **None stated in the files.** The README's "the rest of `public/data/`" makes them ODbL | **Unknown.** See 2.6 |

The ODbL rows name OSM's contributors as their authors, the Overture rows the Overture Maps Foundation. All paths are under `public/data/`.

### The basemap

| Dataset | How it is made | Licence today | OSM? |
| --- | --- | --- | --- |
| **Map tiles**, R2 | Planetiler's OpenMapTiles profile over Geofabrik's OSM extract (`README.md:114-138`) | ODbL data; "© OpenMapTiles" and "© OpenStreetMap contributors" shown | **Extracted** |
| **Styles, sprite, glyphs** | Copied from OpenFreeMap (`README.md:155-160`) | BSD-3-Clause and CC BY 4.0 (styles), CC0 (icons), OFL 1.1 (fonts) | Design, not OSM data |
| **Satellite and Terrain**, studio only | Fetched live from Esri and AWS (`src/features/studio/drawing/studio-basemaps.ts:31-55`) | Each provider's own terms; never stored | Shown, not stored. See 4.3 |
| **A copy of OSM's Philippines extract**, R2 bucket `para-osm` | Copied weekly and served at `osm.para-commute.org` (`.github/workflows/osm-mirror.yml`). Whether it runs today: **Unknown** | ODbL | **A plain copy** |
| **The walking graph** (planned; built in CI only today) | OSRM over an OSM extract (`.github/workflows/walk-router.yml`) | ODbL as a derivative, says `.scratch/walking-router/README.md:156` | **Extracted** |

### Kept, not published

| Dataset (tables in `supabase/schema/snapshot.sql`) | What it holds | Authors | Licence today |
| --- | --- | --- | --- |
| `route`, `route_variant`, `stop`, `route_stop`, `stop_entry_point`, `draft`, `takedown` | The studio's working data, with each line's clicks and stretches | Editors, OSM | ODbL: the README covers "the database it is published from" (`README.md:205-208`) |
| `osm_route_link` | Which OSM relation a route was drawn from | Editors | The same |
| `contribution`, `point_batch`, `hinto`, `contribution_use` | Recorded rides and what was drawn from them. Never public (ADR 0004) | Contributors | **Unclear.** The same README sentence could be read to cover them |
| `contributor`, `contributor_consent`, `editor_name`, `waitlist` (emails; its removal is written, not applied), and the `private` tables | People | – | Personal data, not for licensing |
| `signboard`, `signboard_stop` | The signboard library | Editors | **Unclear**, as above |
| Commuters' route reports, sent to a `report` schema (`workers/site/src/submit.ts:19`). Its migration is not in the repository, so what is kept is **Unknown** | A kind of problem and a free-text note | Commuters | **Unclear**, as above |
| The weekly backup, encrypted, in R2 | Most of the tables above, but not `editor_name`, and **not `osm_route_link`**, the only record of which routes came from OSM (`.github/workflows/backup.yml:187-198`) | – | Not published |
| The old app's backup file | The repository says it is dated 2026-10-30, that only route data was taken from it, and that it is never committed (`.scratch/old-para-routes/spec.md:16-19`). The instructions for this research say it holds personal data. It was not opened for this | – | Not published |

Test files hold small copies of OSM data too (`tests/unit/fixtures/street-walk/`, `tests/e2e/fixtures/basemap/`, `tests/e2e/fixtures/osrm/`, `tests/e2e/fixtures/frozen-map.json.gz`).

**Two mismatches in today's wording.** The README puts "the rest of `public/data/`" under the ODbL, but the Overture files carry other licences, and nothing in the repository shows the old Para routes' authors agreed to it.

## 2. The OSM question, one dataset at a time

### 2.1 Road lines: made from OSM's roads wherever Snap drew them

The studio asks a public router for the road between clicks, and saves what it returns:

```ts
// src/features/studio/drawing/snap.ts:18
const OSRM = 'https://router.project-osrm.org/route/v1/driving';
// :96, for each gap between clicks
return { snap: 'snapped' as const, coordinates, streets: streetRuns(leg.steps) };
```

`coordinates` is the router's own geometry, and `streets` its street names, both from OSM. Most ways to begin a drawing lead here:

| Start | What happens | Code |
| --- | --- | --- |
| Draw with Snap | The editor's clicks go to the router | `snap.ts:139-164` |
| **From an OSM route** | OSM's own points are thinned and become the clicks, then the router answers | `osm-routes/seed-points.ts:5-10`, `use-osm-route-start.ts:74` |
| **From an old Para route** | The old line's points become the clicks, then the router answers. A route with no line gives only its start point | `old-para-routes/use-old-para-route-start.ts:62`, `:75` |
| **From a recording** ("Use this line") | The recording is thinned to at most 25 points, then the router answers | `contributors/actions/contribution-start.ts:54-70`, `use-contribution-start.ts:106` |
| **Extend** | Copies part of another Para line, whatever that was made of | `supabase/migrations/0008_route_borrow.sql` |
| Draw, straight or curved | The editor's own points, no router: `snap: 'freehand'` | `drawing/curves.ts:53-59` |

(Paths are under `src/features/studio/`.) The three "From" starts all call `startWithPoints`, which asks for every gap as `'snapped'` (`drawing/use-drawing.ts:402-409`). So **a line begun from a contributor's own GPS recording is still published as OSM's road geometry**, not as the recording.

A gap the router refuses or doesn't answer is saved as a straight `freehand` stretch (`drawing/snap.ts:139-164`), so `freehand` also counts the router's misses.

**A check on the published files.** We compared the published lines' points with the points of the OSM routes Para holds, at 5 decimals (about 1 metre). That set covers only roads with a mapped bus, jeepney, UV or rail route, so a miss proves nothing.

| Lines | Points | Exactly on an OSM route's point | The same test, points moved about 10 m |
| --- | --- | --- | --- |
| Bus, jeepney, e-jeepney, UV Express (65 lines) | 17,842 | **About 33%** (7% to 58% by line; 30% counting each point once) | about 0.1% |
| LRT and MRT (6 lines) | 992 | **26%** | 0.1% to 0.3% |
| Ferry (2 lines) | 330 | 0% (no ferry in the OSM set) | 0% |

A third of points landing exactly on OSM's is far past chance. It supports what the code says: these lines are built largely on OSM geometry. It can't tell which stretches are not.

**What would settle it:** each stretch is stored as `snapped` or `freehand`. Queries 1 to 4 count them. `freehand` is a candidate for Para's own, not proof: see 2.2, and an editor draws freehand over a map made from OSM.

### 2.2 Train and ferry lines: from OSM's track, most likely

- Migration 0011 says the train directions are "drawn on the track". The script for MRT-7 says it works "the way the rail import made LRT-1's, LRT-2's and MRT-3's", from OSM outlines (`scripts/import/mrt7-stations.mjs:1-3`). The published train lines hit OSM's points 26% of the time.
- **Inferred:** the train lines were copied from OSM's track. The import script itself is not in the repository.
- **Unknown:** the ferry's line. Its stations are OSM's (2.3).
- These lines may be stored as `freehand`, so query 3 listing them does not make them independent.

### 2.3 Stations: made from OSM, by their own notes

75 published hotspots have a note such as `OpenStreetMap way/402882917, 2026-10-02`: LRT-1 (25), LRT-2 (13), MRT-3 (13), the ferry (12) and MRT-7 (12). Most boxes are laid over OSM's outline (`scripts/import/station-box.mjs:1-4`); 16 stations, the 12 ferry ones among them, name only an OSM point. **Made from OSM data.** For MRT-7's 12, the generated SQL says so: "station outlines © OpenStreetMap contributors, ODbL 1.0" (`supabase/apply/20261201120000_mrt7_stations_apply.sql`).

### 2.4 The other 172 hotspots: placed over a map made from OSM

17 terminals and 155 hintuans have no note. Their outlines never touch the router: "every edge is a straight line (no router)" (`drawing/drawing-types.ts:25-30`).

- **For Para's own:** an editor decides where people board, draws the box and names it. OSM has no such boxes.
- **Against:** the editor sees OSM's streets and names while drawing, or Esri's photos. A position or a name could be copied from either. The studio can also show OSM's terminals, landmarks and streets in search.
- **Some came from recordings:** "Draw a hintuan here" starts a 40 m square round a place where a contributor's vehicle stood, or a stop they flagged, for the editor to reshape (`contribution-start.ts:57-82`). Query 6 counts them.
- **Unknown** per hotspot: nothing records what the editor looked at. Only the editors can say.

The **links** between directions and hotspots are worked out by Para's own rule from the lines and the boxes, so they mix both.

### 2.5 Overture places: kept apart, but filtered with OSM

Overture's files are kept apart from OSM's by design. But the build of the map's set, `overture/v1/`, drops "a place OpenStreetMap already has" and points on an OSM road (`scripts/overture/overture.mjs:6-9`). The OSMF's [Horizontal Layers guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline) lists, as a case where sharing is required, a layer defined as what is not found in OSM. Both sets are already public, so little turns on it while everything stays open. It is a question for the lawyer (Q5).

### 2.6 Old Para routes: unknown source

- 902 of the 1,737 have a line. The repository calls them "community routes" (`.scratch/old-para-routes/spec.md:8`), says 49 were verified, and names no terms, no licence and no map they were drawn on.
- Their points match OSM's routes 0.3% to 0.4% of the time, against 0.1% when moved 10 m. Points are a median 220 m apart. **Inferred:** they were placed by hand, not copied from OSM or returned by a router. That says nothing about **which map they were traced over**. If it was Google's, that matters (Q7).
- A route drawn from one is not recorded as such: "nothing is saved by it" (`use-old-para-route-start.ts:32`). So no query can count them. Only the editors can say.

### 2.7 In one table

This says where the data came from. What that means in law is for the lawyer (Q1 to Q4).

| Part of the data | What the repository shows | What would settle the rest |
| --- | --- | --- |
| Snapped stretches of road lines | Made from OSM data | Queries 1, 2 for how much |
| Freehand stretches of road lines | No OSM data found in how they are made, but drawn over an OSM map | Queries 2, 3, then the editors |
| Train lines | Made from OSM data (inferred) | The owner: the import script |
| Ferry lines | Unknown | The owner: the import script |
| 75 stations | Made from OSM data | Origin settled; query 5 confirms |
| 172 other hotspots | No OSM data found in how they are made, but placed over an OSM map | Query 5, then the editors |
| The one station's entrances | Unknown: placed in the studio, with no source noted | The editors |
| Direction and hotspot names, links, fares, lane sides | Para's wording, Para's rules or plain facts | A lawyer: what is protected at all |
| Recordings | No OSM data in them | Queries 6, 7 for their consent |
| Signboard drawings | No OSM data in them | Who took the photos |
| Landmarks, areas, footbridges, terminals, streets, OSM routes, tiles | Extracted from OSM | Origin settled |

## 3. What contributors and editors agreed to

### 3.1 Contributors

Each recording stores the version of the text it was made under (`src/features/contribute/consent/consent-version.ts:1-12`):

| Version | What the person saw |
| --- | --- |
| 1, 2 | The first consent screens. The planned wording is in `.scratch/contribute/spec.md:78-90`; 2 differs only in who is named. The words actually shown were not checked |
| 3 | The screen as `consent-panel.tsx` words it. What changed from 2: `.scratch/contributor-accounts/spec.md:58-65` |
| **4 (in force)** | **No screen.** "Agreed by having an account". A recording that carries no version is also stored as 4 (`consent-version.ts:18-31`), so this group may hold older ones |
| 5 and later | The database is ready for it (an 18-or-older tick and two optional choices), but the app has no such text yet |

What version 3 says, in `src/features/contribute/consent/consent-panel.tsx:22-58`:

- **What for:** "Drawing and checking routes and hintuans, studying how people ride, and machine learning."
- **Who sees it:** "Para's editors see your rides and your name, in the studio … Never the public."

What no version's known text says: who owns the recording, that Para may publish data made from it under the ODbL or any licence, that Para may change the licence, or that others may use it commercially. Version 3 also offers to "delete your account", but the uploads stay when that happens (ADR 0004, amendment of 2026-11-04). The sign-up screens in `src/features/contribute/account/` show no terms either.

The database has been stricter than the texts since 2026-12-23 (`supabase/migrations/20261223090000_contributor_consent.sql:37-46`):

- "May be sold or licensed" (`may_sell`) is **no** on every recording made before text 5: "Every ride already in the table is no for both."
- Withdrawing stops new drawing from a person's rides. Routes already drawn stay.

**Does this let Para relicense?**

- **The recordings themselves:** nothing in the repository gives Para that right, and `may_sell` says no for all of them today.
- **Routes and hintuans drawn from them:** the texts allow the drawing. They are silent on the licence of the result. Whether a contributor has any right in a route an editor drew from their ride is for the lawyer (Q8). On consent, the Data Privacy Act is a separate question from copyright (Q9).

**Planned:** a privacy policy is drafted for the owner and then the lawyer (`.scratch/ready-for-100k/issues/06-privacy-policy-draft.md`), and `/privacy` and `/terms` pages are to follow (`.scratch/launch-v1/issues/02-privacy-and-terms-pages.md`).

### 3.2 Editors

The studio's sign-in shows no terms, and none are in the repository. ADR 0003 mentions three editors. Without a written agreement, who owns each editor's drawing is open (Q10). Query 8 counts the accounts, without names.

### 3.3 Everyone else

- **People who sent code or route reports through GitHub:** "The repo has no separate contributor agreement, so please only send work that is yours to give" (`CONTRIBUTING.md:158-159`). The route report form states no licence (`.github/ISSUE_TEMPLATE/wrong-or-missing-route.yml`).
- **The old app's community:** no terms in the repository.
- **Commuters' route reports** from the map (`src/features/routes/model/route-report-schema.ts`): a kind of problem and an optional note. They ask for nothing about the person, though the note is free text. No licence is mentioned.
- **The credit** is "© Para **contributors**", not one owner, and the map's credits say the routes are "drawn by Para's riders" (`src/features/routes/map/map-attribution.ts:41`), while in the code editors draw them. Changing a licence usually needs the rights holders to agree.

## 4. Other sources

### 4.1 Government

- **Fares** are typed in from official tables, as above.
- **LTFRB circulars** appear only as source tags inside OSM's own route relations (`public/data/osm-routes/v1/`).
- **The DOTC GTFS** (2013 to 2015) is under a DOTC licence, "not an open licence" (`docs/research/ph-commute-apps-feature-bank.md:106`). `PLAN.md:3091-3094` says never to copy its geometry, and that government works are not copyrighted but need approval for profit. No GTFS file is in the repository. OSM's relations are "hand-traced", and none derives from it, per `.scratch/osm-route-start/plan.md:97-108`.
- **The EDSA Carousel's** station names come from Top Gear, mapaPH and an OSM relation (`src/features/routes/model/busway.ts:26-29`). None of its stations is on the published map yet.

### 4.2 Google and Geoportal

Searched: every tracked file, including all of `public/data/`, for Google, Geoportal, NAMRIA, Waze and similar names.

- **Geoportal and NAMRIA:** no data from them. "NAMRIA" appears once, as the name of a bus stop in an OSM route.
- **Google:** no data, no API, no tiles. Google is ruled out for places (`.scratch/establishments/README.md:23`).
- **The studio's search** reads a pasted Google Maps link and offers "Go to this spot", "which only moves the camera" (`src/features/studio/maps/pasted-location-spot.ts:14-17`). It also links out to Google Maps, "so nothing Google finds comes into Para" (`google-maps-search.ts:1`). Nothing is stored. But an editor who goes to a spot found on Google and draws a box there has used Google's position. The written rule, "Never copy positions from Google Maps or Street View", is only in the ticket for station entrances (`.scratch/entry-points-and-bounds/issues/12-mark-the-stations.md:13`).
- **What this check can't see:** what editors looked at, and what map the old app used.

### 4.3 Esri's satellite pictures

The studio shows Esri World Imagery, and its comment says it is there to "help trace a route" (`studio-basemaps.ts:12-17`). The launch plan tells editors to "check the line against the basemap and Satellite" (`.scratch/launch-v1/spec.md:68`). The same file says "Going live needs Esri's free developer key" (`:31-36`); the address it uses has none.

Whether Para may do that is **unknown**:

- The OSM wiki quotes an Esri grant of "the non-exclusive right to use the World Imagery map to trace features and validate edits", and to share the result through a GIS clearinghouse. It also says free use in one's own application is for "applications that are entirely centered around editing OpenStreetMap" ([OSM wiki, Esri](https://wiki.openstreetmap.org/wiki/Esri)).
- Esri's own pages could not be read for this, so these are second-hand quotes. The lawyer should read Esri's terms directly (Q6).

### 4.4 What Google's terms say

Google Maps' [additional terms](https://www.google.com/help/terms_maps/) (last modified 2026-01-27) forbid using Google Maps "to create or augment any other mapping-related dataset". That is the reason for the owner's rule, and for Q7.

## 5. Options, side by side

None is recommended here. Each needs the lawyer's answers first.

### What no option can do

- **Take back what is published.** Git history and any copy keep each version and its licence. ODbL 9.1 and 9.2 protect people who keep to it.
- **Hide the data of a public app.** The phone must download the lines to draw them. `para.ph/data/` can be read by anyone, whatever the repository's setting.
- **Remove OSM's share-alike from OSM-derived data.** Only replacing that data could.
- **Protect plain facts.** That a jeep runs from Tala to SM Fairview may not be protectable at all (Q3).

### Option A: keep everything under the ODbL

- **Needs:** little change. Say what the README means for the Overture files, the old Para routes and the recordings. Write contributor and editor terms so that the ODbL grant is clear.
- **Costs:** anyone may reuse the data, in business too. `PLAN.md:3114-3116` adds that OSM's share-alike, if it reaches the route database, is "incompatible with exclusive data licensing later". That holds for the OSM-based lines under Option B too.
- **Gives:** credit, and share-alike against a competitor who publishes a changed copy.
- **Can't:** stop commercial use. The ODbL allows it.

### Option B: a separate licence for Para's own data from now on, the OSM-derived part staying ODbL

For example [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) for hotspots, names and recordings-based data.

- **Separate the databases.** Two sets of files, each with its own licence field and credit. The OSMF's [Collective Database guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) treats two sets as independent when a type of data is "either all OSM or all non-OSM" in a region. Today one index mixes them: 75 OSM stations and 172 others are one list, and the links join hotspots to OSM-based lines. A public ODbL derivative must stay under the ODbL or a compatible licence, with no further restrictions (ODbL 4.4a, 4.8). **Inferred:** CC BY-NC adds one, so it would not qualify.
- **Record each thing's origin** from now on. Nothing marks it reliably today, except the station notes, `snap`, `osm_route_link` and `contribution_use`.
- **Keep offering the ODbL part** as a database, free, to anyone who sees the map (ODbL 4.6).
- **Get the rights.** Written terms from editors and contributors, and an answer on the old routes.
- **The lines would likely stay ODbL** unless redrawn from something else (**Inferred**; Q1). `PLAN.md:3118-3119` names the clean sources: freehand from personal knowledge, or Para's own GPS recordings. Publishing the recording's own line, not the router's, would be new work.
- **A CC licence is also for good:** CC BY-NC 4.0 is "irrevocable" (section 2(a)(1)) for whoever already received a copy.
- **Can't:** reach the hotspots already published under the ODbL. Anyone may keep using those copies, so the new licence protects additions and changes.
- **Cost:** two licences to explain. Under NC terms some open projects and companies could no longer take part, and Para's data would stop being "open data" by the usual definition.

### Option C: publish less, or protect by other means

Each can go with A or B. The cost is less open data, more to run, and for a trademark, fees:

- **Keep internal data internal.** The ODbL does not require sharing a database that is only used inside the organisation (4.5c). Recordings are already private.
- **Terms of use for the site or an API**, as long as they don't restrict the ODbL part (4.7, 4.8).
- **The name and logo**, already kept out of every licence (`README.md:196-199`). A registered trademark is a separate route.
- **Being current.** `PLAN.md:3109-3112` gives this as the reason for choosing the ODbL: a copy of one day's file is not kept up to date.

### Making the repository private

This is a different question from the licence. A private repository doesn't change the ODbL, and **the published map would still be public** on the site. It hides what is written after the change. On 2027-01-01 the repository has 1 fork and 2 stars.

| What | Today, public | If private | Source |
| --- | --- | --- | --- |
| Copies already made | – | "Public forks are not made private"; stars and watchers are erased | [GitHub: visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) |
| **Merge queue** (`staging` uses it) | Works for a public repository of an organisation | Only on GitHub Enterprise Cloud: "private repositories owned by organizations using" it ([GitHub's docs source](https://raw.githubusercontent.com/github/docs/main/data/reusables/gated-features/merge-queue.md)) | [GitHub's announcement](https://github.blog/changelog/2023-07-12-pull-request-merge-queue-is-now-generally-available/) |
| **Branch rules** on `main` and `staging` | Work on the Free plan | Not on the Free plan: need GitHub Team or Enterprise Cloud for an organisation | [GitHub: protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) |
| **Environment secrets** (`publish`, `backup`, `tiles`, `osm-mirror`, `app-release`) | Work | Free plan: public repositories only. So the publish, backup, tiles, OSM copy and app release would stop working until the plan is raised | [GitHub: environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) |
| **CI minutes** | Free, without limit | $12 a month included on the Free plan, about 2,000 minutes at $0.006. One full CI run is about 91 job-minutes (`.scratch/studio-private/README.md:62`), so about 22 runs | [GitHub: Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| CI machines | 4 cores, 16 GB | 2 cores, 8 GB, so runs take longer | [GitHub: runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) |
| **Code scanning** (`codeql.yml`) | Free | Needs paid GitHub Code Security, on Team or Enterprise. Dependabot alerts stay | [GitHub: Advanced Security](https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security) |
| **Claude for Open Source** | Can apply | The terms don't say the repository must be public. They ask for work on a project "under an OSI-approved open-source license" and recent "public open-source contribution activity", so a private Para would stop counting towards it | [The terms](https://www.anthropic.com/claude-for-oss-terms) |
| **Codex for Open Source** | Can apply | The form asks for a public repository's address and to "confirm you have set the repository visibility to public" | [OpenAI](https://openai.com/form/codex-for-oss/) |
| Addresses on GitHub | The README, the contributor app's download and its update check (`README.md:54-57`), and the map's credit link (`src/features/routes/map/map-attribution.ts:42`) | They stop opening for the public, so the licence text and the app's release would need another home | The repository |
| The ODbL offer | The data is in git | Still met by `para.ph/data/`, if the licence text and the credit stay reachable there (Q12) | ODbL 4.2, 4.6 |

The plan is "Free organisation … (owner to confirm)" in `docs/operations.md:46`. A narrower plan, moving only the studio's code to a private repository, is in `.scratch/studio-private/README.md`.

## 6. Questions for a lawyer

1. Are Para's snapped road lines a Derivative Database of OSM under the ODbL? Does it matter that Para got them from a router's answers, one stretch at a time, and not from a copy of OSM?
2. Is the whole published index one Derivative Database, or could the hand-drawn hotspots, their names and the links be an independent database beside the lines?
3. What protects Para's own data in the Philippines: copyright in a compilation, contract, or unfair competition? Is there any separate right in a database there, and what would apply in the EU or the UK?
4. Does drawing a hotspot by hand, over a map made from OSM, make its position OSM-derived? Does it change if the editor knows the place from riding?
5. Are the map's Overture files (`overture/v1/`, not the search one) affected by being filtered against OSM?
6. May Para trace or check lines over Esri World Imagery and publish the result? If not, what follows for lines already drawn that way?
7. The old app's routes: does the owner have the right to publish and relicense what its community sent? What if they were traced over Google's map?
8. Do contributors hold any right in their recordings, or in routes drawn from them? Is a stated use ("drawing and checking routes") enough to publish under the ODbL, and under another licence?
9. Is "having an account" (version 4, no screen) valid consent under the Data Privacy Act for those uses, and for machine learning?
10. Who owns an editor's drawings with no written agreement? What should editor and contributor terms say so that Para can publish under the ODbL now and choose later: a licence to Para, or an assignment? Must it be in writing?
11. Can Para publish new versions of a hotspot under a second licence, when earlier versions are out under the ODbL? Who must agree, given the credit "© Para contributors"?
12. If the repository goes private, is serving the files at `para.ph/data/` with the licence and the credit enough for ODbL 4.2 and 4.6?
13. Does the README's "the database it is published from" already place contributors' recordings, or the signboard library, under the ODbL? How should it be reworded?
14. Do the signboard drawings, made from photos of real painted boards, need anyone's permission? Does their CC BY-NC-ND licence sit well beside an ODbL index that names them?
15. Are the fare tables free to use in an app, and in a commercial one: LTFRB's, LRTA's and DOTr's as government works, and LRMC's as a private company's?

**For the lawyer, the Philippine provisions we found** in the [IP Code, RA 8293](https://lawphil.net/statutes/repacts/ra1997/ra_8293_1997.html) (an unofficial copy):

- **Section 172.1(i):** maps are protected works when original.
- **Section 173.1(b):** so are "compilations of data and other materials which are original by reason of the selection or coordination".
- **Section 175:** no protection for an idea or for "mere data as such".
- **Section 176.1:** no copyright in a government work, but "prior approval" is needed to use one for profit.
- **Section 180.2:** copyright is not assigned between living people without "a written indication of such intention".
- We found no separate database right among the rights Section 4.1 lists. We did not read the whole law.

## 7. What the owner can do next

1. Run [counts.sql](counts.sql) in the Supabase SQL editor, one block at a time, and keep the answers for the lawyer. Every statement is a `SELECT`, and the answers are counts, dates and route names, never people. They were tried on a throwaway copy of the schema with made-up rows, never on the live database.
2. Ask the editors: did you ever place a box or a line from Google Maps or Street View? Which hotspots do you know from riding?
3. Find what map and what terms the old app had, and the script that made the train and ferry lines on 2026-10-02 and 2026-10-03.
4. Take sections 1 to 6 and the answers to the lawyer.

## How this was checked

- The code was read at the commit above; line numbers are from it.
- The counts (42 routes, 247 hotspots, 75 notes, the point matches) come from the committed files in `public/data/`.
- A separate reviewer checked the claims, the line numbers and the counts against the repository, but not the web pages.
- Licence and GitHub pages were read on 2027-01-01. They can change.
- The git history available here is cut short, so the words consent versions 1 and 2 really showed were not checked.
