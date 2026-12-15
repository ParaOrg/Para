# Area files

The data for area search, in the studio only for now (the owner, 2026-12-15): an editor searches
"Marikina" or "Tumana" and picks it. A city or municipality gets its outline (purple dots, no fill)
and the camera fits to it; a barangay is searchable, and a pick only moves the camera and drops the
search's dot. Search reads the index on the first letter typed; an outline is read only when its
area is picked. The barangay outlines are built and kept all the same: the commuter area search
(2026-12-11) may draw them later. The outlines come from OpenStreetMap's administrative boundaries
only, under the ODbL.

```
scripts/areas/build.sh [work dir] [out dir]   # out dir defaults to public/data/areas/v1
node scripts/areas/measure.mjs <out dir>       # sizes, raw, gzip and brotli
```

| File | What it does |
| --- | --- |
| `build.sh` | Fetches the Philippines extract (`scripts/osm-mirror/fetch-extract.sh`), keeps `r/boundary=administrative` from the whole extract, exports it with osmium and runs `areas.mjs`, then `measure.mjs` |
| `areas.mjs` | Picks the areas, finds each barangay's town, simplifies the outlines and writes the files |
| `area-select.mjs` | Which boundaries are areas, which kind each is, and the simplification tolerance |
| `area-geometry.mjs` | Bounding boxes, point-in-polygon and the label point |
| `simplify.mjs` | Douglas-Peucker on each ring in metres, rounding, and the check that no edges cross |
| `area-file.mjs` | The files' shape: the index's text, an outline's text, and the index's check |

## Which areas

OSM tags the Philippines' boundaries by `admin_level`: 3 region, 4 province, 6 city or
municipality, 10 barangay. Levels 5, 7, 8 and 9 are groupings in between (Manila's districts and
zones, Quezon City's and Caloocan's districts, congressional districts) and are left out.

- **Kind.** A level 10 boundary is a `barangay`. A level 6 one is a `city` or a `municipality`, as
  its `border_type`, `admin_type:PH`, `place` or `official_name` says. When none says, it is called
  a `municipality` and the build names it in its log, to be fixed in OSM itself.
- **In the box.** An area is kept when its label point lies in the map's panning box
  (`scripts/tiles/area.mjs`). The outline stays whole, even past the box's edge. The camera cannot
  be fitted to a place whose middle is outside the box, so an area mostly past the edge is left out.
- **Parent.** A barangay's town is the city or municipality that holds its label point, tested
  against the town's unsimplified outline. OSM's relation membership (`subarea`) covers only a few
  towns and its `is_in` tags only about a fifth of barangays, so containment is used, and the
  `is_in` tags check it. A barangay whose town is not kept is left out with it.

## The index

`index.json`: the licence and the credit in its first fields, as in the landmark file, then one
area per line, sorted by kind, name and id.

```json
{
  "schema": 1,
  "license": "ODbL-1.0",
  "attribution": "© OpenStreetMap contributors",
  "license_note": "Derived from OpenStreetMap data, …",
  "source": "https://download.geofabrik.de/asia/philippines/philippines-latest.osm.pbf",
  "extract_at": "2026-12-06T21:21:20Z",
  "kinds": ["city", "municipality", "barangay"],
  "areas": [
    {"id":"r1225795","name":"Tumana","kind":"barangay","parent":"r146949","bbox":[121.0857,14.65072,121.1028,14.66527],"label":[121.09472,14.65654]},
    {"id":"r146949","name":"Marikina","kind":"city","bbox":[121.07437,14.61773,121.13503,14.67579],"label":[121.10558,14.64096]}
  ]
}
```

| Field | Meaning |
| --- | --- |
| `id` | The OSM relation (`r…`), or a closed way (`w…`); also the outline's file name |
| `name` | OSM's `name`. Many barangays are numbers ("Barangay 45", or just "45"), so show the parent beside them |
| `kind` | `city`, `municipality` or `barangay` |
| `parent` | A barangay's city or municipality, by id; always in the index |
| `bbox` | `[west, south, east, north]` of the whole outline, rounded outwards, so the camera can fit before the outline loads |
| `label` | `[lng, lat]`, a point surely inside the area, for a pin or a label |

## An outline

`<id>.json`: one GeoJSON Feature on one line, which MapLibre can take as a source's data as it is.

```json
{"type":"Feature","id":"r146949","properties":{"name":"Marikina","kind":"city","attribution":"© OpenStreetMap contributors"},"geometry":{"type":"MultiPolygon","coordinates":[[[[121.10,14.68],…]]]}}
```

Always a MultiPolygon: Caloocan, Manila and Taguig come in more than one piece. Rings are closed,
have at least four positions, and no two edges cross or touch, except in the few outlines OSM
itself draws that way (the build names them).

## Simplification

The tolerance is one pixel after zooming in two steps from the fit: the area's longest side across
a 360-pixel phone screen, divided by 4, and never above 10 m. Marikina (about 6.5 km across) gets
4.5 m, Quezon City the 10 m ceiling, Tumana 1.3 m, the median barangay 0.9 m; a Manila barangay of
150 m gets 0.1 m, below the 0.5 m floor, so only the rounding touches it. Coordinates are rounded to 5 decimals (about 1.1 m), as fine as OSM's
boundaries are drawn. When a simplified outline has crossing edges, the tolerance halves and it
tries again.
