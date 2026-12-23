# 08: One place card

Status: built by the pull request for branch claude/commuter-search-08-place-card
Type: task
Blocked by: 03, 05, 06. Open questions 4 and 5 in `../README.md`, recommended answer approved by the owner, 2026-12-22.
Design: frame 6 (Figma `5385:2707`); the landmark pin, Button (Primary, full width), the Hintuan and Terminal icons.

## What to build

Every pick opens one place card: a hintuan, a station, a terminal, a Para place, a landmark, an area or a street. A tap on a hotspot on the map still opens its HintuanCard, as today. A route pick opens its cards (ticket 04).

**On the map:**
- A pin with the name at the picked point (`LandmarkPin`, with the name beside it as frame 6 draws it).
- The camera fitted: to the point, to an area's box, or to a street's box, as today's picks move it (`lookAt`, `fitArea`).
- An area keeps its outline while the card is open, with no "Hide boundary" (open question 5).

**The card** (a sheet over the map, `routes/cards/place-card.tsx`):
- **Header:** the name (20 bold, the card's heading, so a screen reader hears what the pin says) and "kind · area" under it (ticket 05). ✕ on the right goes back to the results with the text kept, focus on the row that opened it.
- **"Go here":** a full-width purple button (Button, Primary). It opens Go here for this place (Go here ticket 02). Until that ticket lands the button is left out, never drawn dead.
- **Routes near here:** the hintuans within 600 m of the place, straight-line, nearest first (open question 4; today's `NEAR_HERE_M` is 500, and the place card is now its only reader). A street looks from every point along it, as today (`landmark.reach`).
  - A terminal with routes is listed as a hintuan is.
  - An area, a barangay too, lists the ones inside its outline, by name and with no distance; with none inside, those within 600 m of its edge, nearest first, each with its distance from the edge, "Hintuan · 50 m from its edge" (one whose own box crosses the edge has none). If the outline didn't load, those within 600 m of its point, "90 m away". A barangay's outline is read for this and not drawn.
  - Each hintuan: its icon, its name, "Hintuan · 90 m away".
  - Under it, its routes' names as links in brand purple, separated by " · ".
  - A route name opens that route's cards with "‹ Results" back (ticket 04's path).
  - None: "No Para routes near here yet", as today.
- **For a Para place or hotspot picked,** the same rule applies: its own hintuans are the nearest, so they come first.

**The field** keeps the picked name while the card is open (frame 6's note); a phone hides the field under the card, as under any card.

**What goes:**
- `routes/search/routes-near-here.tsx`, its look replaced by the card's section.
- Place search ticket 07's "Go here" on each hintuan row: `useCardCamera`'s `goHere`, `letGoalGo` and `goalLandmark`, and the trip card's walk line from a landmark goal (`walkToLandmark`), once nothing reads them. Go here's trip (Go here ticket 11) takes their place.

**Recents:** the pick joins Recents (ticket 03).

## Acceptance checks

- **Stories:**
  - a landmark with three hintuans near;
  - a Para hintuan;
  - a street;
  - an area;
  - none near;
  - a long name;
  - long route lists that wrap.
- **Unit check** for the hintuans within 600 m and their order (`tests/unit/landmark-search-test.mjs`, updated for the new reach).
- **e2e** (CI):
  - pick a landmark: the pin, the card, its routes near here;
  - a route name opens its cards and "‹ Results" comes back;
  - ✕ returns to the results with the text and focus kept;
  - a hotspot tapped on the map still opens its HintuanCard.
- Keyboard: Tab reaches ✕, Go here and each route link in order. A ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/cards/place-card.tsx`, `place-card-routes-near.tsx`, their stories; `src/app/public-map/use-search-pick.ts` (what a pick opens).
- Changed: `routes/model/landmark-search.ts` (`NEAR_HERE_M`), `routes/map/landmark-pin.tsx` (the name), `routes/map/use-card-camera.ts` (the goal removed; it may only shrink), `public-map-app.tsx` (may only shrink).
- Removed: `routes/search/routes-near-here.tsx`.
- `tests/e2e/phone-test.mjs`.
