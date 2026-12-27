# 05: Honest walking

Status: built by #1614 (the pieces; ticket 11 wires them into the trip). Changed 2026-12-23 (the owner): the trip's two walks follow the streets
Built already: the walk's words and the maps link (2026-12-10).
Type: task
Blocked by: none. Open question 9 in `../../commuter-search/README.md` (where the walking icon goes).
Design: frame 11 (Figma `5385:2707`, [open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)).

## What to build

**Built** (2026-12-10):
- `walkInWords` (`routes/model/walk-words.ts`);
- `mapsAppLink` and `mapsPlatformOf` (`routes/model/maps-app-link.ts`).

**The walks' words.** Frame 11 writes them as a sentence, "About 180 m in a straight line". `walkInWords` gives "about …": the card capitalises it (or the function takes a capital), with its unit check updated.

**The dashed walks on the map** (`routes/map/go-here-walks.ts`, a MapLibre layer owned as the map's other layers are):
- One line for each walk: the start to the boarding hintuan, the get-off hintuan to the place. Along the streets where the phone finds a way, else straight (2026-12-23, below).
- The look: text/secondary, 3 wide, dashes 2 on and 6 off, round caps, a white halo under it.
- Drawn while the Go here trip is open; gone when it closes.
- They never use the routes near's footprints (`walk-foot.ts`). They do use its street walk (`geo/street-walk.ts`) since 2026-12-23.

**"Open in your maps app":**
- A Secondary button with the external-link icon, for the walk to board only: from the start to the boarding hintuan.
- `mapsAppLink(mapsPlatformOf(navigator.userAgent), start, boardAt, name)`:
  - Android's `geo:` link (the commuter's own app routes from where they are);
  - iPhone's `maps://`, Apple Maps;
  - a computer's openstreetmap.org foot directions.
- No Google link, and no router in Para.
- A link (`<a>`), not a button with a click handler, since it leaves the page.

**The walking icon:** Temaki's pedestrian icon (CC0), the SVG and its licence line beside the two Temaki icons already in `routes/map/establishment-icons/temaki/`, or in the card icons' folder if the cards draw it; say which in the PR. Where it shows is open question 9; it is not drawn until answered.

**Not in the launch:** the footbridge hint (footbridges ticket 04 was folded in here). It is not in the approved design, and it needs the major roads as data. It moves after launch with the rest of Phase 2.

## Acceptance checks

- **Unit checks:** `tests/unit/walk-words-test.mjs` for the capital; `tests/unit/maps-app-link-test.mjs` as it is.
- **The layer:** a unit check of the layer's paint and layout (dash, width, caps, halo) against the values above, as the other layer checks do (`tests/unit/walk-layers-test.mjs` is the pattern).
- **Stories:** the button, and a map story with the two walks.
- e2e (CI) comes with ticket 11, which draws them.
- A ds-reviewer PASS; CI green.

## Files likely touched

New: `src/features/routes/map/go-here-walks.ts`, `go-here-walks.tsx` (the component owning the layer), `src/features/routes/cards/open-in-maps-link.tsx`, the Temaki SVG. Changed: `routes/model/walk-words.ts` and its check.

## Comments

2026-12-10: two of the three logic parts are built. `walkInWords` (`routes/model/walk-words.ts`) says a walk, and `mapsAppLink` with `mapsPlatformOf` (`routes/model/maps-app-link.ts`) hands it to the phone's maps app, each with unit checks. Android's `geo:` link names only the end, so the app routes from where the commuter is. The footbridge hint is not built. It needs the major roads (trunk, primary, secondary) as data beside `footbridges.v1.json`, which the repo doesn't have yet, and the ticket says to measure its size before it goes near the opening code. That is a build step in `scripts/landmarks/build.sh` and its own change.

2026-12-21: rewritten from the owner's approved Figma (frame 11) and answers. The maps link is for the walk to board only; the footbridge hint waits until after launch.

2026-12-22: built. The dashed walks are `routes/map/go-here-walk-layers.ts` (the look, the data, adding and clearing) and `go-here-walks.tsx` (GoHereWalks, drawn while its `walks` prop is set), under the routes' rim, checked by `tests/unit/go-here-walks-test.mjs`. Their colour is text/secondary, a new Figma-keyed `TEXT_COLOURS` in `map-colours.ts` that `map-colours-test.mjs` holds to tokens.css; the halo is Map/Label/halo at 90%, 7 wide, as frame 11 binds it. `walkInWords` now starts with a capital. `routes/cards/open-in-maps-link.tsx` is the Secondary ButtonLink. The walking icon is `routes/cards/walk-icon.tsx`: Temaki's pedestrian (CC0) path inlined in currentColor, as the cards' other icons are, so it takes its words' colour; at 20 until the owner draws its size and colour. Ticket 11 mounts GoHereWalks and places the link and the icon.

2026-12-23: the owner asked for both walks of an open trip to follow the streets, with the walk the phone already works out for Routes near you. It was: "They never use the street walk".
- **Where:** the look is the same (dashed, text/secondary, 3 wide, the halo); only the path changes. The options list keeps its straight-line metres, and so does the ranking.
- **When:** the map holds the streets only where it is looked at closely (its tiles at zoom 14 or deeper), so a long trip opens straight. Each walk is looked for when the camera stops with both its ends in sight at that zoom (`map/go-here-street-watch.ts`), and again as more of the tiles round it come in, until all are. A way found stands while the trip is open; one found in part of the tiles may give way once, to a shorter one.
- **Words:** a walk along the streets says its minutes and its own length, "4 min walk · 320 m" (`streetWalkInWords`): Routes near's "4 min walk" with the metres. A straight one says "About 180 m in a straight line", as before.
- **Straight for good:** a walk under 30 m, and one where the streets give no way with every tile in (an end over 150 m from any street, no way across, or a way over three times as long), as for Routes near.
