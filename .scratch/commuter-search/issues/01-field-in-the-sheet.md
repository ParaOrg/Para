# 01: The field in the sheet and the desktop panel

Status: built by the pull request for branch claude/commuter-search-01-field
Type: task
Blocked by: none. Open questions 1, 7 and 13 in `../README.md`; recommended answer approved by the owner, 2026-12-22.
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
- The field tops the docked 384 panel, where the first card starts. Here it is drawn once at the panel's top by the page's wiring, not inside a sheet's header.
- While something is typed, the results replace the first card inside the panel; clearing the field brings the first card back. The map and its buttons stay.
- Esc closes the list; a second Esc clears the field.
- **A card open:** the field stays at the panel's top, over the card, as the bar stays over the cards today (open question 13).
- **The cards start under the field.** The page keeps setting `--sheet-float-top`, which BottomSheet's `corner` and `dock` kinds read, now to the field's top and height in the panel. It stays one static class on the page's root, as today, stepped down under the update card and the offline pill as the bar's tops are now. The first card, a card, a route list and a trip all float under it.

**What changes and what goes:**
- The floating bar: `app/public-map/place-search-bar.tsx`'s card over the map goes.
- `app/public-map/sheet-top-under-search.ts` stays, trimmed:
  - `SHEET_TOP_UNDER` (`--sheet-float-top`) keeps its three places (the map's top, under the offline pill, under the update card), its values worked out again from the field's height in the panel. It is now set with a card open or not, since the field stays over cards on a wide map.
  - `CONTROLS_UNDER` (`--search-drop`) is no longer set: with no bar over a phone's map, the top corners' controls keep their 24. Its readers fall back to 0; ticket 09 takes them out.
- `shared/ui/bottom-sheet.tsx` is not changed: its `corner` and `dock` keep reading `--sheet-float-top`.
- The "Hide boundary" control and the area boundary stay working, placed under the field.

**How:**
- The resting field imports no search code. The search (rows, sources, results) loads on first focus, through `app/public-map/lazy-parts.ts`, as the bar loads today. Say in the PR the `shared` chunk's and the opening's gzipped weights before and after.
- On a phone both first cards carry the same field. Put the head (grabber, field, Cancel) in one component that both sheets render in their header, rather than in each.
- The raised height is a numeric snap on the sheets that exist. `public-map-app.tsx` is at its baseline (343) and must not grow: the wiring goes in a new file in `app/public-map/`. `shared/ui/bottom-sheet.tsx` (385 of its 394) is not changed here.
- Keep `isPlaceSearchShown` (`VITE_PLACE_SEARCH`) gating it, as it gates the bar today. Keep the root's `data-place-search="on"` (`public-map-app.tsx`): the suites read it to know the search is built in (`tests/e2e/phone-test.mjs`, `loop-test.mjs`).

## Acceptance checks

- **Stories:** the field in Rest, Focused and Typing, and a long query. The phone's idle sheet at rest and raised, over ExploreCards and over NearbySheet. The wide map's panel with the field, then with results.
- **e2e** (CI only), updated to find the field by its new name ("Search") where they found the combobox "Search places":
  - `tests/e2e/phone-test.mjs`'s search steps, which also check that a tap raises the sheet and Cancel lowers it, that with a card open the field is hidden on a phone, that on a wide map the first card comes back when the field is cleared, and that on a wide map an open card's top is under the field's bottom, not over it;
  - `tests/e2e/loop-test.mjs` (about line 681, "Escape in place search over a place's card", at 1280 × 800): it types in the field with a place's card open. With open question 13's recommended answer (on a wide map the field stays at the panel's top over a card) the step keeps its meaning and only finds the field by its new name. If the owner answers otherwise, the step is rewritten: with a card open there is no field to type in.
- **Keyboard:** Tab reaches the field; Esc twice as above; focus returns to the field after Cancel.
- `npm run build`'s weight checks pass (CI): `shared` under 80 kB gzipped, the groups under 420 kB.
- A ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/search/commuter-search-field.tsx` and its stories; `src/app/public-map/search-sheet-head.tsx` (or a name for what it is); a new wiring file in `src/app/public-map/`.
- Changed: `src/app/public-map/idle-sheet.tsx`, `nearby-sheet.tsx`, `explore-cards.tsx`, `use-explore-sheet.ts`, `lazy-parts.ts`, `sheet-top-under-search.ts` (trimmed, new values), `public-map-app.tsx` (only to swap the bar for the head; no growth), and the stories of the sheets it changes. The stories that set `[--sheet-float-top:7.375rem]` by hand (`explore-cards.stories.tsx`, `timeline-route-detail-card.stories.tsx`, `bottom-sheet.stories.tsx`'s `underSearch`) take the new value if it changes.
- Removed: `src/app/public-map/place-search-bar.tsx`.
- `tests/e2e/phone-test.mjs`, `tests/e2e/loop-test.mjs`.

## Notes

- About 12 files with the stories and the suites; keep each under 150 lines.
- The suites run on CI, never on this PC.
