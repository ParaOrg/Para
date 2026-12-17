# The studio's search files

What the studio's place search looks through besides its hotspots and the landmarks: every
Overture store and eatery, drawn on the map or not, every named OpenStreetMap establishment, and
every named OpenStreetMap street.
Built monthly by `scripts/landmarks/build.sh` (`scripts/search/`); never edited by hand. Only the
studio reads the stores (`overture.json`, `osm.json`), when its search opens. The street files are
read by the studio's search and the public map's, each file only when a query needs it. The public
map's offline copy keeps none of them.

| File | From | Licence |
| --- | --- | --- |
| `overture.json` | [Overture Maps Places](https://docs.overturemaps.org/guides/places/), the release it names | Per source, below. © Overture Maps Foundation |
| `osm.json` | The OpenStreetMap establishments in `../../establishments/v1/` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © OpenStreetMap contributors |
| `streets/` | OpenStreetMap's named highways in the map's area (`scripts/search/streets.mjs`) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © OpenStreetMap contributors |

The two are never merged: `osm.json` holds no Overture place, and `overture.json` no OpenStreetMap
one.

## Overture's licences

Each Overture place comes from one or more of Overture's sources, under that source's licence
([Overture's attribution page](https://docs.overturemaps.org/attribution/)):

| Source | Licence | Text here |
| --- | --- | --- |
| Meta, Microsoft and Overture's own | Community Data License Agreement – Permissive 2.0 | `LICENSE-CDLA-Permissive-2.0.txt` |
| Foursquare | Apache License 2.0, © 2024 Foursquare Labs, Inc., with its notice | `LICENSE-Apache-2.0.txt`, `NOTICE` |
| AllThePlaces | CC0 1.0 | `LICENSE-CC0-1.0.txt` |

## What Para changed

Only places inside the map's area are kept; from Overture, those with its confidence of at least
0.7, in a store category, a lodging one (hotels, inns, resorts) or one the map draws, open, and
whose name does not read like an address. Each place keeps its name, its category (Overture's
primary one, or the OpenStreetMap kind), and its point rounded to 5 decimals: `[name, category
index, lng, lat]`, the categories listed once at the top.

## The street files

`streets/index.json` holds the credit, the extract's date, the number of streets and the keys;
each key's file, `streets/<key>.json`, holds every street with a word in its names that starts
with those two letters or digits, after short forms are written out and initials in a row joined
("Gen. Luna St." is "general luna street", so it is in `ge.json` and `lu.json`; "J. P. Rizal" is
"jp rizal", in `jp.json` and `ri.json`). Words that only say what kind of road it is ("street",
"avenue", "road") give no key. A search reads the file its query's first such word needs, or two
while its last word is a short form half typed ("gen" for "General" or "Geneva"). The key files
carry no date, so a file whose streets did not change stays the same from one refresh to the next.

Matching goes by the start of a word, so a search never finds a street by letters in the middle of
a word ("wealth" for Commonwealth), nor with a typo in the first two letters of the word it reads
the file by.

A street is the ways of one name (as folded) in one city or municipality that meet, an end of one
within 150 m of any segment of the other: a road through four cities is four streets, each naming
its city. Each row is `[way id, name, road size, city, barangay, west, south, east, north, lng,
lat, other names?]`: the road size is 0 for a motorway to a secondary road, 1 a tertiary, 2 any
other; the city and barangay are indices into the file's `places` (-1 for none), found from the
area files (`../../areas/v1/`); the box rounds outwards; the point is the street's vertex nearest
its middle; the other names are its ways' `alt_name`, `old_name` and `short_name`, and its
ways' names that read differently once folded ("Gen. Luna St." and "General Luna Street" read
alike, so only one is kept), four at most.
