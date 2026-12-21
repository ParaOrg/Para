# 01: The field in the sheet and the desktop panel

Status: ready-for-agent
Type: task
Blocked by: none. Open questions 1, 7 and 13 in `../README.md`; recommended answers assumed.
Design: frames 1, 2 and 12 (Figma `5385:2707`); the part `CommuterSearchField` (Rest, Focused, Typing) and `SheetGrabber`.

## What to build

**The field** (`routes/search/commuter-search-field.tsx`, new): the Figma part `CommuterSearchField` in its three states.
- Grey filled (bg/fill/fill-secondary), 40 tall, 12 corners, the search icon, placeholder "Search a place, hintuan or route".
- Typing shows the clear ✕.
- A combobox named "Search", as `PlaceSearch`'s field is today: `aria-expanded`, `aria-controls`, `aria-activedescendant`.
- Tokens only. A value the Figma uses with no token gets the token first (`sync-tokens`).

**On a phone:**
- **At rest:** the field sits at the top of the first card's sheet, under the grabber; the sheet's white head joins it to the card below. The first card is unchanged: Ways to explore (ExploreCards) or Routes near (NearbySheet).
- **Focused:** a tap raises the sheet to 56 from the top, the map in sight above it. "Cancel" (brand purple) appears right of the field. Cancel blurs the field, empties it and returns the sheet to the height it had.
- **Typing:** today's results (`PlaceSearchResults`, its look unchanged until ticket 06) fill the raised sheet in place of the first card.
- **A card open** (a place, a route list, a trip): the field is hidden, as the first card is.

**On a wide map (`@float`):**
- The field tops the docked 384 panel, where the first card starts.
- While something is typed, the results replace the first card inside the panel; clearing the field brings the first card back. The map and its buttons stay.
- Esc closes the list; a second Esc clears the field.
- **A card open:** the field stays at the panel's top, over the card, as the bar stays over the cards today (open question 13).

**What goes:**
- The floating bar: `app/public-map/place-search-bar.tsx`'s card over the map.
- `app/public-map/sheet-top-under-search.ts`, the one place that sets `--sheet-float-top` and `--search-drop`. With it gone the page no longer sets them, and every reader falls back to its default of 0: the wide map's cards start at the panel's top, and the corners' controls keep their 24.
- **The readers stay in this ticket.** Taking them out touches `shared/ui/bottom-sheet.tsx`, which the studio's sheets use too, so it is ticket 09's own change, with its own check on the studio.
- The "Hide boundary" control and the area boundary stay working, placed under the field.

**How:**
- The resting field imports no search code. The search (rows, sources, results) loads on first focus, through `app/public-map/lazy-parts.ts`, as the bar loads today. Say in the PR the `shared` chunk's and the opening's gzipped weights before and after.
- Both first cards carry the same field. Put the head (grabber, field, Cancel) in one component that both sheets render in their header, rather than in each.
- The raised height is a numeric snap on the sheets that exist. `public-map-app.tsx` is at its baseline (343) and must not grow: the wiring goes in a new file in `app/public-map/`. `shared/ui/bottom-sheet.tsx` (385 of its 394) is not changed here.
- Keep `isPlaceSearchShown` (`VITE_PLACE_SEARCH`) gating it, as it gates the bar today. Keep the root's `data-place-search="on"` (`public-map-app.tsx`): the suites read it to know the search is built in (`tests/e2e/phone-test.mjs`, `loop-test.mjs`).

## Acceptance checks

- **Stories:** the field in Rest, Focused and Typing, and a long query. The phone's idle sheet at rest and raised, over ExploreCards and over NearbySheet. The wide map's panel with the field, then with results.
- **e2e** (CI only), updated to find the field by its new name ("Search") where they found the combobox "Search places":
  - `tests/e2e/phone-test.mjs`'s search steps, which also check that a tap raises the sheet and Cancel lowers it, that with a card open the field is hidden, and that on a wide map the first card comes back when the field is cleared;
  - `tests/e2e/loop-test.mjs` (about line 681, "Escape in place search over a place's card", at 1280 × 800): it types in the field with a place's card open. With open question 13's recommended answer (on a wide map the field stays at the panel's top over a card) the step keeps its meaning and only finds the field by its new name. If the owner answers otherwise, the step is rewritten: with a card open there is no field to type in.
- **Keyboard:** Tab reaches the field; Esc twice as above; focus returns to the field after Cancel.
- `npm run build`'s weight checks pass (CI): `shared` under 80 kB gzipped, the groups under 420 kB.
- A ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/search/commuter-search-field.tsx` and its stories; `src/app/public-map/search-sheet-head.tsx` (or a name for what it is); a new wiring file in `src/app/public-map/`.
- Changed: `src/app/public-map/idle-sheet.tsx`, `nearby-sheet.tsx`, `explore-cards.tsx`, `use-explore-sheet.ts`, `lazy-parts.ts`, `public-map-app.tsx` (only to swap the bar for the head; no growth), and the stories of the sheets it changes.
- Removed: `src/app/public-map/place-search-bar.tsx`, `sheet-top-under-search.ts`.
- `tests/e2e/phone-test.mjs`, `tests/e2e/loop-test.mjs`.

## Notes

- About 12 files with the stories and the suites; keep each under 150 lines.
- The suites run on CI, never on this PC.
