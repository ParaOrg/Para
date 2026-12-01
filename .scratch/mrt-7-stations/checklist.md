# MRT-7 stations to draw in the studio

Status: ready-for-human. Twelve of the fourteen are made by script
(`scripts/import/mrt7-stations.mjs`, 2026-12-01) as paste files for the owner to apply,
`supabase/apply/20261201120000_mrt7_stations_{check,apply,revert}.sql`, with the steps in
`supabase/apply/README.md`, "The MRT-7 stations". Tala and San Jose del Monte are not on
OpenStreetMap, so they are still to draw by hand. A station is ticked below once the script makes
its box; the box reaches the commuter map when the owner applies the files and republishes.

The owner decided on 2026-11-29 to draw MRT-7's stations as **hintuan boxes**, stations only, with
**no MRT-7 route line** while the line isn't running. Then the jeep and bus routes that pass them
list them as stops (ADR 0010: a road route stops at every hintuan its line passes). When MRT-7
opens, its train line is added and these same boxes become its stations.

## How the script makes each one

As the rail import made LRT-1's, LRT-2's and MRT-3's (2026-10-02): a rectangle over the station's
outline on OpenStreetMap, laid along its track, at least 20 m wide, named "_sign_ Station" without the line (the owner,
2026-12-01: as MRT-3's stations read on the map),
its informal name what people say, the sign's name an alias where the two differ, and its note the
OpenStreetMap way it came from. Then cut to reach at most 59 m, so a tap in it while drawing a route
lands in its middle (PR #1325). On Commonwealth most stations' outlines span the road, so most boxes
come out square, 42 to 59 m; University Avenue reaches across to the roads instead (below). No `line` is set. The links are the studio's own save rule on each
route already drawn.

## How to draw one by hand

For Tala and San Jose del Monte, or a box the owner redraws.

- In the studio, draw the box over the station structure, on the road side the jeeps use, as a
  **hintuan**.
- **Informal name:** the station's own name (for example "Regalado"). Hotspots that share an
  informal name become one place, so an MRT-7 box joins any existing place with the same name. The
  owner wants that, except where the name is ambiguous (see Quirino).
- Keep each box at most 60 m across if the station allows it. Then tapping inside it while drawing
  a route puts the point at its centre (PR #1325).
- Approve and publish. The box only reaches the commuter map after a publish.

## The stations, north to south

The locations come from Para's landmarks file (`public/data/landmarks.v1.json`, built from
OpenStreetMap; © OpenStreetMap contributors, ODbL). Each link opens the spot on OpenStreetMap.

- [ ] **San Jose del Monte**: informal "San Jose del Monte". **Not on OpenStreetMap** (2026-12-01): no
  station, building or stop of that name, and no coordinates on Wikidata (Q4784085). MRT-7's track
  on OpenStreetMap ends at buffer stops near 14.7706, 121.0788, short of Tungko. Draw it by hand.
- [ ] **Tala**: informal "Tala", so it joins the existing **Tala Jeepney Terminal** place, as the
  owner wants. **Not on OpenStreetMap** (2026-12-01), nor on Wikidata. Draw it by hand.
- [x] **Sacred Heart**: informal "Sacred Heart". 14.75033, 121.08409,
  [OSM](https://www.openstreetmap.org/?mlat=14.75033&mlon=121.08409#map=18/14.75033/121.08409).
  Made: 43 × 43 m, 4 links.
- [x] **Quirino**: informal **"Quirino Highway"**, not "Quirino", so it doesn't merge with
  LRT-1's Quirino station in Malate. 14.73546, 121.06668,
  [OSM](https://www.openstreetmap.org/?mlat=14.73546&mlon=121.06668#map=18/14.73546/121.06668).
  Made: "Quirino Station", 58 × 58 m, alias "Quirino", 7 links. On the map LRT-1's Quirino Station
  reads "Quirino Station" too; the places stay apart (Quirino Highway, Quirino).
- [x] **Mindanao Avenue**: informal "Mindanao Avenue". 14.73303, 121.06124,
  [OSM](https://www.openstreetmap.org/?mlat=14.73303&mlon=121.06124#map=18/14.73303/121.06124).
  Made: 59 × 59 m, 7 links.
- [x] **Regalado Avenue**: informal **"Regalado"**. 14.70649, 121.06793,
  [OSM](https://www.openstreetmap.org/?mlat=14.70649&mlon=121.06793#map=18/14.70649/121.06793).
  Made: 59 × 59 m, alias "Regalado Avenue", 7 links.
- [x] **Doña Carmen**: informal "Doña Carmen". 14.70509, 121.07844,
  [OSM](https://www.openstreetmap.org/?mlat=14.70509&mlon=121.07844#map=18/14.70509/121.07844).
  Made: 59 × 34 m, 9 links.
- [x] **Manggahan**: informal "Manggahan". 14.69755, 121.08727,
  [OSM](https://www.openstreetmap.org/?mlat=14.69755&mlon=121.08727#map=18/14.69755/121.08727).
  Made: 58 × 58 m, 9 links.
- [x] **Batasan**: informal "Batasan". 14.68514, 121.08630,
  [OSM](https://www.openstreetmap.org/?mlat=14.68514&mlon=121.08630#map=18/14.68514/121.08630).
  Made: 45 × 45 m, 9 links.
- [x] **Don Antonio**: informal "Don Antonio". 14.67707, 121.08264,
  [OSM](https://www.openstreetmap.org/?mlat=14.67707&mlon=121.08264#map=18/14.67707/121.08264).
  Made: 44 × 44 m, 9 links.
- [x] **Tandang Sora**: informal "Tandang Sora". 14.66344, 121.06748,
  [OSM](https://www.openstreetmap.org/?mlat=14.66344&mlon=121.06748#map=18/14.66344/121.06748).
  Made: 42 × 42 m, 9 links.
- [x] **University Avenue**: informal "University Avenue". 14.65504, 121.05492,
  [OSM](https://www.openstreetmap.org/?mlat=14.65504&mlon=121.05492#map=18/14.65504/121.05492).
  On OpenStreetMap the station is only its 23 m platform in the middle of Commonwealth, with the
  road lines 28 to 31 m off, so the owner chose (2026-12-01) a box that reaches the road on each
  side, past 60 m if it must: 20 m along the track, 58 m across. Made: 11 links. It reaches 59.5 m as
  the studio measures it, so today a Snap tap inside it still centres on it; regenerated after a
  road line moves outward it would pass `MAX_CENTRED_M`, and a tap inside it would stay where it
  lands.
- [x] **Quezon Memorial Circle**: joins the place of the Quezon City Hall NHA Interchange
  terminal (the owner, 2026-12-01). The script reads that terminal's informal name when it runs and
  gives it to the box, the sign's name its alias. On the live tables of 2026-12-01 the terminal's
  informal name is **"Quezon City Hall"** (the published file of 2026-11-30 still says "Quezon
  Memorial Circle"), so today the box is "Quezon City Hall", alias "Quezon Memorial Circle"; were
  the terminal renamed back, a regenerate would follow it. 14.65223, 121.04759,
  [OSM](https://www.openstreetmap.org/?mlat=14.65223&mlon=121.04759#map=18/14.65223/121.04759).
  Made: 52 × 52 m, 0 links (no route drawn passes it yet).
- [x] **North Avenue (common station)**: **not skipped**, because MRT-3's North Avenue box does
  **not** cover it. The landmarks file's point (14.65763, 121.03629) is the Metro Manila Subway's North Avenue station
  (OpenStreetMap node 13565942044, network "Metro Manila Subway"), not MRT-7's. MRT-7's is its own
  platform by the North Triangle Common Station (way 910344270, 14.65515, 121.03207,
  [OSM](https://www.openstreetmap.org/?mlat=14.65515&mlon=121.03207#map=18/14.65515/121.03207)),
  some 330 m north of MRT-3's box. Made: "North Avenue Station" (on the map MRT-3's reads the same),
  51 × 44 m, informal "North Avenue", so it and MRT-3's box
  are one place, "North Avenue", as the owner confirmed (2026-12-01); 0 links (no route drawn passes
  it yet).

## Still open

- Tala and San Jose del Monte: draw by hand, or add them to the script's `STATIONS` once
  OpenStreetMap has them and regenerate.
- The owner applies the paste files and republishes.
