# MRT-7 stations to draw in the studio

Status: ready-for-human

The owner decided on 2026-11-29 to draw MRT-7's stations as **hintuan boxes**, stations only, with
**no MRT-7 route line** while the line isn't running. Then the jeep and bus routes that pass them
list them as stops (ADR 0010: a road route stops at every hintuan its line passes). When MRT-7
opens, its train line is added and these same boxes become its stations.

## How to draw each one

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

- [ ] **San Jose del Monte**: informal "San Jose del Monte". Location not found yet; OpenStreetMap's
  query servers were down on 2026-11-29 and 2026-11-30.
- [ ] **Tala**: informal "Tala", so it joins the existing **Tala Jeepney Terminal** place, as the
  owner wants. Location not found yet, for the same reason.
- [ ] **Sacred Heart**: informal "Sacred Heart". 14.75033, 121.08409,
  [OSM](https://www.openstreetmap.org/?mlat=14.75033&mlon=121.08409#map=18/14.75033/121.08409)
- [ ] **Quirino**: informal **"Quirino Highway"**, not "Quirino", so it doesn't merge with
  LRT-1's Quirino station in Malate. 14.73546, 121.06668,
  [OSM](https://www.openstreetmap.org/?mlat=14.73546&mlon=121.06668#map=18/14.73546/121.06668)
- [ ] **Mindanao Avenue**: informal "Mindanao Avenue". 14.73303, 121.06124,
  [OSM](https://www.openstreetmap.org/?mlat=14.73303&mlon=121.06124#map=18/14.73303/121.06124)
- [ ] **Regalado Avenue**: informal **"Regalado"**. 14.70649, 121.06793,
  [OSM](https://www.openstreetmap.org/?mlat=14.70649&mlon=121.06793#map=18/14.70649/121.06793)
- [ ] **Doña Carmen**: informal "Doña Carmen". 14.70509, 121.07844,
  [OSM](https://www.openstreetmap.org/?mlat=14.70509&mlon=121.07844#map=18/14.70509/121.07844)
- [ ] **Manggahan**: informal "Manggahan". 14.69755, 121.08727,
  [OSM](https://www.openstreetmap.org/?mlat=14.69755&mlon=121.08727#map=18/14.69755/121.08727)
- [ ] **Batasan**: informal "Batasan". 14.68514, 121.08630,
  [OSM](https://www.openstreetmap.org/?mlat=14.68514&mlon=121.08630#map=18/14.68514/121.08630)
- [ ] **Don Antonio**: informal "Don Antonio". 14.67707, 121.08264,
  [OSM](https://www.openstreetmap.org/?mlat=14.67707&mlon=121.08264#map=18/14.67707/121.08264)
- [ ] **Tandang Sora**: informal "Tandang Sora". 14.66344, 121.06748,
  [OSM](https://www.openstreetmap.org/?mlat=14.66344&mlon=121.06748#map=18/14.66344/121.06748)
- [ ] **University Avenue**: informal "University Avenue". 14.65504, 121.05492,
  [OSM](https://www.openstreetmap.org/?mlat=14.65504&mlon=121.05492#map=18/14.65504/121.05492)
- [ ] **Quezon Memorial Circle**: informal "Quezon Memorial Circle", which joins the place the
  Quezon City Hall NHA Interchange terminal already carries. 14.65223, 121.04759,
  [OSM](https://www.openstreetmap.org/?mlat=14.65223&mlon=121.04759#map=18/14.65223/121.04759)
- [ ] **North Avenue (common station)**: **skip it if MRT-3's North Avenue box already covers the
  spot.** The landmarks file's point (14.65763, 121.03629,
  [OSM](https://www.openstreetmap.org/?mlat=14.65763&mlon=121.03629#map=18/14.65763/121.03629))
  may be the future subway's station rather than MRT-7's, so check it before drawing.

## Still open

- Tala and San Jose del Monte's locations, once OpenStreetMap's servers answer again.
- On 2026-11-30, none of these was on the published map (165 hotspots checked).
