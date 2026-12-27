# 02: The route card, both ways

Status: claimed

Figma: part `47:1017` of `0U3mSMkDgwYQTWS7V2dpGw`, its states on `47:8042` (page A).

## What changes

- **The home list only.** Routes here and the hintuan card take the same card in step 7. The studio's hotspot card keeps its own.
- One card a route (`NearRouteCard`), with a line for each way that can be caught within 400 m. Each way opens its own trip.
- `routesNearby` gives each way where it is boarded, how far off that is and how long the ride is. It is boarded where its trip boards it (`fromYouBoard`), so the card and the walk say one distance.
- A way that ends where the commuter stands is left out while the other way leaves from there.

## Choices Figma does not settle

- **On the road, far from a place.** A jeep is flagged down where its line passes. When its nearest place is over 150 m from there, the card names no place.
- **Via.** Two routes can share both ends, so a way still says "Via Almar" under its end, as the old card did.
- **The fare** is for the ride from where it is boarded to the way's end, on the overview line scaled to the full length the index holds. Against the full lines it agreed on 3,709 of 3,718 rides; the other 9 are one step apart, at a kilometre's edge. No line file is fetched for the list.

## Left for later steps

- The heading "Routes near you" and the search above it: step 3.
- The trip's own fare is still the whole route's, so it can be higher than the card's for a commuter who boards midway: step 6.
