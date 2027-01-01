# The published map's contract

What a reader of Para's published map may rely on, and what Para promises not to break. It is written for the commuter apps in the stores ([ADR 0023](adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)), which are built in another repository and keep running for months on phones that never update.

The published map is a set of static files. The publish writes them each night from what editors approved, and Cloudflare serves them. Commuters read these files and never the database ([ADR 0001](adr/0001-commuters-read-a-published-file.md)).

**The schemas are the source of truth.** This page explains them and does not replace them. Each file's schema is in `src/features/routes/published/` or `src/features/routes/model/`, and the publish checks the index, every line file and the fares against it before writing. Words in _italics_ are the glossary's ([CONTEXT.md](../CONTEXT.md)).

## The promises

1. **Addresses are fixed.** Every address below keeps working while a store version reads it. The site is `https://para.ph` and the tiles are `https://tiles.para.ph`. Never read `www.para-commute.org` or `tiles.para-commute.org` (the old names, which lapse), or a `workers.dev` address.
2. **Every JSON file says its shape,** a whole number in `schema`. The one exception is an area's outline, `/data/areas/v1/<id>.json`: a plain GeoJSON Feature, whose shape is its folder's `v1`.
3. **A change within a shape only adds.** A new field may appear at any time. A field is never removed or renamed, and its values never change meaning, without a new shape.
4. **A new shape gets a new address.** The number is in the file's name (`index.v6.json`) or its folder (`/v1/`), and the old address keeps the old shape. Two addresses are older than this rule and have no number: `/data/index.json` (shape 2) and `/data/lines/` (shape 2, which every index has shared). A new shape of the line files would get a new folder.
5. **An older shape is kept for as long as a store version still reads it,** and for a month at least for the website's own installed copies. Before one is dropped, check which app versions are still in use.
6. **Nothing here needs a key, an account or a cookie,** and nothing about the person asking is needed to answer.

A new value in a field a reader already knows (a new vehicle in `mode`, a new hotspot `kind`) makes an older reader skip that row. So far each new `mode` has been given a new shape, with the older ones written without it, because the readers of the day refused the whole file for one such row.

## What a reader must do

These are what the website's reader does (`fetch-index.ts`, `parse-index.ts`, `fetch-line.ts`). The apps' core does the same, and is held to it by the parity cases.

- **Ignore a field it does not know.**
- **Check that the index is a map at all, then its `schema`, before any row.** A number higher than the reader knows means the map was published for a newer version of the app: say so, and don't draw it. An index with no `schema` counts as shape 1, which no reader reads any more. Any other number than the one asked for is refused.
- **Skip a row it cannot read, not the whole map.** A direction, hotspot or link that does not parse is left out, and so is every link that points at a row left out. If there were directions and none is left, refuse the file.
- **Drop only the field** when a hotspot's `bound` or `entry_points`, or a direction's `lane_side`, cannot be read. The row stays.
- **Check that the answer is JSON.** A JSON address with no file answers **200 with an HTML page**, not a 404. Never store that answer, and treat it as a failure. A signboard that does not exist answers 404.
- **Keep the last good copy of the index,** and show it, marked as not refreshed, when there is no network, no answer in time (the website waits 3 seconds), any answer that is not a 200 or 304, or one that is not JSON. A file that is JSON but is refused (too new, another shape, no direction it can read) is said as it is, never covered by the copy.
- **Wait after a 429.** It means this address, which a mobile network shares among many phones, asked for too much in a minute; it says nothing about the file. Keep showing what is there, never store the answer, and don't ask for that file again before the seconds in `Retry-After` have passed (a minute where there is none), plus a random 0 to 15 seconds so that phones refused together don't come back together. Refused again, wait again. `para.ph/data/` and `tiles.para.ph` each have a limit of their own. The website's is `refused.ts`.
- **Show the credit** in the file's `attribution` wherever its data is shown. The basemap has a credit of its own, which its style does not carry (see The basemap).

## Caching

- **JSON files** are sent with `Cache-Control: public, max-age=0, must-revalidate` and an `ETag`. Keep the ETag with the copy and send it back as `If-None-Match`, exactly as received (it may start with `W/`). Unchanged, the answer is a 304 with no body.
- **The index's `published_at` moves only when its content does.** A night with no change writes the same bytes.
- **Signboards** are sent `immutable` for a year. A changed signboard gets a new name, so one kept under a name is never out of date.
- **Tiles, styles, sprites and glyphs** carry their own `Cache-Control` and `ETag`. Obey them, and don't read a meaning into the ETag's text.

## The index

`https://para.ph/data/index.v6.json`, shape 6 (`MAP_FILE_URL` and `MAP_FILE_SCHEMA` in `map-file.ts`; `index-schema.ts`). Every route, hotspot and link, with each direction's _overview_. It is all the map needs to draw at once.

The file uses the database's words. The website translates them as it reads, and the apps' core should do the same, so that the rules read alike on both sides.

| In the file | In the code | What it is |
| --- | --- | --- |
| `schema` | – | 6 |
| `published_at` | `publishedAt` | When this content was published, ISO 8601, UTC |
| `license`, `attribution` | the same | `ODbL-1.0`, and the credit to show |
| `variants` | `directions` | The directions |
| `stops` | `hotspots` | The hotspots |
| `links` | `links` | Which direction stops at which hotspot |

`source_revisions` is the publish's own bookkeeping. Don't read it.

A coordinate is always `[longitude, latitude]`.

### A direction (`variants`)

`direction-schema.ts`.

| Field | Type | What it is |
| --- | --- | --- |
| `id` | text | Names its line file too |
| `route_id` | text | Its route. Usually two directions share one, a loop has one |
| `direction_name` | text or null | `UP Diliman → UPLB`, generated. A loop's is its signboard, `UP - Ikot` |
| `origin_terminal`, `destination_terminal` | text or null | |
| `reversed` | true or false | `false` runs from the route's head to its tail, `true` is the way back |
| `confidence` | `drawn` or `verified` | |
| `overview` | GeoJSON LineString or null | The line thinned at 5 m. Null, or absent, for a direction not drawn yet |
| `metres` | number or null, may be absent | The length of the full line. Fares and distances use this, never the overview's length |
| `signboards` | list of file names, may be absent | Its signboards, in order |
| `lane_side` | 1 or -1, may be absent | The side of the road its stripe takes. Absent means 1 |
| `route` | see below | |

`route`: `id`, `signboard` (text or null), `long_name` (text or null), `mode`, `fare_note` (text or null), `head_stop_id`, `tail_stop_id`, `via` (text or null), `name` (generated), `route_code` (the line, `LRT-1`; text or null, may be absent) and `is_loop` (`true` on a loop, else absent).

- `mode` is one of `jeepney`, `e_jeepney`, `uv_express`, `bus`, `p2p`, `tricycle`, `lrt`, `mrt`, `ferry`, `busway`.
- **A loop has neither end:** `is_loop` is `true` and both end ids are null. Every other route has both. A row that breaks this is not readable.
- **A line's points run the way it was drawn, which is not always the way it is ridden.** The route's ends say which way (`drawnFromTheEnd` in `timeline.ts`).

### A hotspot (`stops`)

`hotspot-schema.ts`.

| Field | Type | What it is |
| --- | --- | --- |
| `id` | text | |
| `name` | text | What is written on the ground |
| `informal` | text or null | What people say. Lists, cards and route names show it in place of `name`, unless it is null or blank (`hotspotLabel`). The label on the map's box shows `name`, a station's without its line in front (`nameOnMap`) |
| `aliases` | list of text | Other names people use |
| `kind` | `terminal` or `hintuan` | |
| `point` | GeoJSON Point | |
| `area` | GeoJSON Polygon or null | Its box |
| `note` | text or null | |
| `created_at` | text | |
| `line` | text or null, may be absent | The train, ferry or Carousel line it is a station of |
| `bound` | `Northbound`, `Southbound`, `Eastbound` or `Westbound`, or null, may be absent | The one way of travel it serves. Null or absent means every way |
| `entry_points` | list, may be absent | A station's entrances: `bound` (one of the four, or `Both`) and `at`, a coordinate |

### A link (`links`)

`route_variant_id` (the direction), `stop_id` (the hotspot) and `stop_sequence` (a number). **Use the number only to order a direction's links.** It puts the hintuans in the order the line, as drawn, reaches them. A terminal is linked by an editor and may be 0 because the line never enters its box, so a route's ends come from `head_stop_id` and `tail_stop_id`, never from the links. The number counts points of the line as the studio stores it, before thinning, which is not published, so it is never an index into `overview` or a line file's `shape`. Two links of one direction may have the same number, when two boxes meet one part of the line. `orderLinked` in `timeline.ts` settles which comes first.

### The older shapes

`index.v5.json`, `index.v4.json`, `index.v3.json` and `index.json` (shape 2) are the same map with fewer routes, and without a hotspot's `bound` and `entry_points`, for installed copies of the website. `map-file.ts` and `scripts/publish/shapes.mjs` say what each leaves out. **No store app has shipped yet, so the oldest shape one will read is 6 or later.**

## Line files

`https://para.ph/data/lines/<direction id>.json`, shape 2 (`line-file-schema.ts`). A direction's full line, thinned to within half a metre. Read it when the direction is opened, and keep the overview on the map if it does not come.

| Field | What it is |
| --- | --- |
| `schema` | 2 |
| `id` | The direction's id. Refuse a file whose id is not the one asked for |
| `shape` | GeoJSON LineString, or null |
| `pass` | The stretches where it passes its hintuans, each a list of coordinates. May be absent |
| `passKey` | What `pass` was worked out against. May be absent |
| `beside` | The hintuans it stops at beside its line: each an `id`, and `from` and `to` in metres along the line. Absent when there are none. Their stretches come last in `pass`, one each, in the same order |

- **Use `pass` only when `passKey` matches** the key worked out from the index in hand (`passKey` in `line-pass.ts`, `publishedStretches` in `published-pass.ts`). An index and a line file kept from different nights may not agree. When they don't, work the stretches out from the line, or draw none.
- A direction with no line has no file.

## Fares

`https://para.ph/data/fares.v1.json`, shape 1 (`FARE_FILE_URL` and `FARE_FILE_SCHEMA` in `fare-file-schema.ts`). What a ride costs, so that a new fare reaches a phone without an app update. About 32 kB, 3 kB compressed. Ask for it when you ask for the index, with its own `ETag`.

The website does not read it. It prices from its own tables (`fares.ts`, `rail-fares.ts`), the file is written from those tables, and a check holds the two equal. `fare-file.ts` prices a ride from the file alone: port that.

**Every amount is a whole number of centavos. Every date is a day in Manila,** `YYYY-MM-DD`, from its midnight.

| Field | What it is |
| --- | --- |
| `schema` | 1 |
| `free` | The modes nobody pays for, each `{ "mode": "ferry" }` |
| `by_distance` | The modes priced by how far the ride is, each a `mode` and its `rules`, oldest first |
| `by_station` | The lines priced from station to station, each a `line` (a route's `route_code`), its `stations` and its `tables`, oldest first |

A rule of `by_distance`:

| Field | What it is |
| --- | --- |
| `from` | The day it took effect, or will |
| `minimum`, `minimum_km` | The fare of the first kilometres, and how many they are |
| `per_km` | What each kilometre after them adds |
| `discount_percent` | What students, seniors and PWDs are let off |
| `round_to` | A fare is rounded to the nearest multiple of this, a half up |
| `source` | Where the numbers come from, in words |

A table of `by_station`:

| Field | What it is |
| --- | --- |
| `from` | The first day of these prices, regular and discounted together. The operator's own matrix may be older: `source` says |
| `source` | Where the numbers come from, in words |
| `regular`, `discounted` | Each two grids, `card` (a beep card) and `ticket` (a single journey ticket). A row for each station ridden from and a column for each ridden to, in the order of `stations`; null where there is no ride |

`stations` is a list of names for each station, the map's own first.

### Pricing a ride

1. **Is its mode in `free`?** It is free, and has no regular or discounted fare.
2. **Is its `route_code` a line of `by_station`?** Price it by its stations, and never by its metres. Find each station by any of its names, comparing lower-cased with everything but `a`–`z` and `0`–`9` left out. The low end of the fare is the card's, the high end the ticket's. A station the line does not have, or a null, is no fare. Show a fare only when it has both the regular and the discounted.
3. **Is its mode in `by_distance`?** Price it by the metres ridden: between the two places picked, or the whole ride from the trip's Start to its End, which may be shorter than the direction's `metres` (`trip-timeline.ts`, `ride.ts`). Count a part kilometre both down and up, which gives the two ends of the fare. For each: `minimum + per_km × (km − minimum_km)`, or `minimum` under `minimum_km`. For the discounted fare, take the discount off that first. Then round, once: don't cut to whole centavos in between.
4. **Anything else has no fare.** Say so. Never guess one.

**Of a list of rules or tables, use the last whose `from` is on or before the day of the ride.** A new fare may be published before its date, and the app then changes by itself at Manila's midnight. None begun yet is no fare.

**Show whole pesos:** the low end rounded down and the high end up, one number when they agree (`₱14`, `₱24–26`; `pesoRange` in `peso.ts`).

### Reading it

- **Take the modes, lines and stations from the file,** not from a list in the app. One priced for the first time is a new entry in this shape. One the app does not know is simply never asked for.
- **Check `schema` before the rest.** Refuse any number but 1, and a file with no number.
- **Refuse the file whole if any of it cannot be read,** unlike the index's rows: a rule left out would let an older fare pass for today's. Unreadable is also an empty `rules` or `tables`, one not oldest first, a mode or a line listed twice, a grid without one row and one column for each station, a ticket cheaper than the card, and a fare in one of the two grids and null in the other.
- **Keep the last good copy whenever the new file does not come or is refused,** too new included. Here the fares differ from the index, whose refusal is said and never covered by the copy: a whole file a few days old is nearer the truth than no fare, and the map still shows.
- **Ship a copy in the app** for a phone that has not reached the network yet. Any good copy fetched wins over it, after an app update too.
- **A fare these fields cannot say** (another way of rounding, a fare by the hour) is a new shape at a new address. This one keeps what it can still say rightly, and leaves out the mode it cannot.

## Signboards

`https://para.ph/data/signboards/<name>`, where `<name>` comes from a direction's `signboards`. Each is an SVG picture. They are Para's own drawings under their own licence, CC BY-NC-ND, not the map data's ODbL (`public/data/signboards/LICENSE.md`).

## The other map files

From OpenStreetMap and Overture. A workflow rebuilds them monthly, all but the area files, which are rebuilt by hand. The website reads each only when it first needs it, and the map works without any of them.

| Address under `https://para.ph` | What it holds | Schema |
| --- | --- | --- |
| `/data/map-landmarks.v1.json` | Big places the map names at city zoom | `map-landmark-file-schema.ts` |
| `/data/terminals.v1.json` | OpenStreetMap's terminals, not Para's own | `terminal-file-schema.ts` |
| `/data/footbridges.v1.json` | Footbridges, with their lifts and steps | `footbridge-file-schema.ts` |
| `/data/landmarks.v1.json` | Landmarks for place search. About 2 MB before compression | `landmark-file-schema.ts` |
| `/data/areas/v1/index.json`, `/data/areas/v1/<id>.json` | Cities and barangays, and each one's outline | `area-file-schema.ts` |
| `/data/establishments/v1/index.json`, `/data/establishments/v1/<cell>.json` | Shops and services, by 0.05° cell | `establishment-file-schema.ts` |
| `/data/overture/v1/index.json`, `/data/overture/v1/<cell>.json` | More places, in the same cells. Never mix the two: their licences differ | `overture-file-schema.ts` |
| `/data/search/v1/streets/` | Streets for place search | `src/features/routes/search/street-files.ts` |

These readers are stricter than the index's: a file with a row they cannot read is refused whole, so a new `kind` in one of them needs a new address.

**Not part of this contract:** `/data/osm-routes/`, `/data/old-para-routes/` and `/data/search/v1/osm.json` and `overture.json` are the studio's. They may change or go at any time.

## The basemap

- **Read the style:** `https://tiles.para.ph/styles/<name>`, where `<name>` is `liberty`, `positron` or `fiord`. It names the tiles, the sprite and the glyphs.
- **Never write a tile's address into the app.** The style carries it with the build's name (`{z}/{x}/{y}.pbf?v=…`), and the monthly build changes it.
- **Show its credit:** © OpenStreetMap contributors and © OpenMapTiles. The style file has no attribution in it, so an app must add it, as the website does (`src/features/routes/map/map-attribution.ts`).
- **Send no `Origin` header.** A native app has none, and is answered. An origin the tiles server does not know gets a 403.
- The website draws its own changes over these styles in `src/features/routes/map/`. They are not in the style file.

## The offline map

The whole basemap's tiles as one file, for a download a person asks for. Two addresses, and no tile is ever fetched one by one to fill a phone: the rate limit refuses that.

### What to download

`https://tiles.para.ph/offline/v1/metro-manila.json`, shape 1 (`workers/tiles/src/offline.ts`). Always the build commuters are served now.

| Field | What it is |
| --- | --- |
| `schema` | 1 |
| `file` | The file's name. Treat it as text, and read nothing into it |
| `bytes` | Its exact size |
| `sha256` | The SHA-256 of the whole file, 64 lower-case hexadecimal digits |
| `built_at` | When it was built, ISO 8601, UTC |

It is sent with a strong `ETag` and `Cache-Control: public, max-age=300, no-transform`. **A 404 means there is nothing to offer now** (the live build has no SHA-256): don't show the download, or keep the one on the phone, and ask again another day.

### The file

`https://tiles.para.ph/offline/v1/<file>`, with `file` from the description. About 80 MB, a PMTiles v3 archive: gzipped vector tiles to zoom 14 in the OpenMapTiles schema, the same ones the style names. It holds no style, sprite or glyphs: keep those from the addresses the style gives.

| Asked with | Answer |
| --- | --- |
| nothing, or `HEAD` | 200, with `Content-Length`, `Accept-Ranges: bytes`, a strong `ETag` and `Cache-Control: public, max-age=31536000, immutable` |
| `Range: bytes=<n>-` | 206 from byte `n`, with `Content-Range`. One range at a time: several are answered with the whole file |
| `Range`, and `If-Range` with another file's ETag | 200, the whole file from its start |
| a `Range` that starts past the end | 416, with `Content-Range: bytes */<size>` |
| a name that is no build, or a build no longer kept | 404 |

### What a client must do

- **Check the size and the SHA-256 of the whole file before using it,** after a resumed download too. When either is wrong, delete it and start again. Never draw from a file not checked yet.
- **Resume with `Range` and `If-Range`,** the `If-Range` being the file's `ETag` from the first answer, exactly as received. **Look at the status:** a 206 goes on from where it stopped, a 200 is the whole file again and replaces what was kept.
- **Don't ask for more once the part is `bytes` long:** check it. On a 416, do the same with what is there, and start again when it fails.
- **Finish the build that was started,** against the description it started with, even when the description has moved on. An older build usually stays for a while, so a download paused over a monthly build can finish, but that is not promised. On a 404, forget the part and read the description again.
- **Keep the old file until the new one is checked.**
- **After a 429, wait** as for any other file (What a reader must do). Each request counts once, whatever its size, so one download is one request.
- **Show the basemap's credit** over it, as online.

A new field may be added to the description. Anything else gets a new folder, `/offline/v2/`, and `v1` keeps answering for as long as a store version reads it.

## What is not published

- **Anything about a person,** a recording or a vote.

## Changing a published file

1. Adding a field? Add it to the schema as optional, and to this page. No new shape.
2. Anything else is a new shape: a new number at a new address, with the old one still written (`map-file.ts` has the steps, `scripts/publish/shapes.mjs` writes them).
3. Before dropping an old shape, check that no store version in use reads it.
4. A new fare is not a new shape. Change the table in `fares.ts` or `rail-fares.ts`, run `npm run fares:write`, and commit both, with the parity cases exported again. It reaches the website and the file with the same deploy, and a phone the next time it asks, which the app does daily.
5. Export the parity cases again if an answer changed, and tell `para-mobile`.
