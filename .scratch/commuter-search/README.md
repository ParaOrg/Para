# Commuter search

Status: ready-for-agent (the owner approved the Figma proposal and every recommendation on 2026-12-21). Plan only: no code in this folder's pull request.
Type: plan
Part of: [Launch v1](../launch-v1/spec.md). Go here is planned in [`../go-here/`](../go-here/README.md); its launch tickets are listed below.

The design: Figma file `MGPQFPjemLbzjNqAI5Ny4D`, page "Proposal: Commuter search", node `5385:2707` ([open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)). Frame numbers below (frame 3, frame 8b) are that page's.

Words as in `CONTEXT.md`. A **place card** here is the one card a search pick opens (frame 6). A **first card** is what the public map shows with nothing open: Routes near (NearbySheet) or Ways to explore (ExploreCards).

## What and why

Today the commuter's search is a white bar floating over the top of the map. On a phone it hides as soon as a card opens; its results are one flat list; a route can't be searched; a pick opens a hotspot's card or a landmark's routes near here, two different screens. Go here, a one-ride plan from where the commuter is, was paused until after launch.

The owner's goal for launch: search the way Apple Maps does it. The field lives in the sheet, a tap raises it, nothing typed shows shortcuts and recents, results come in groups, and every pick opens one place card with a big "Go here". Go here comes into the launch with it.

## The owner's decisions (2026-12-21)

**Search**

1. **The field moves into the bottom sheet.** A grey filled field (bg/fill/fill-secondary, 40 tall, 12 corners) under a grabber at the top of the sheet; the sheet's white head joins it to the first card (frame 1). Placeholder "Search a place, hintuan or route".
2. **Focus raises the sheet** to full height (the owner, 2027-01-02; 56 from the top, the map in sight above it, before), with "Cancel" in brand purple right of the field, which returns the sheet to rest (frame 2).
3. **Desktop:** the field tops the docked 384 panel, where the first card starts today. While searching, the results replace the first card inside the panel; the first card comes back when the field is cleared, and a press or focus on the empty field brings the chips and Recents back (item 4). ↑↓ move, ↵ opens, Esc closes the list and a second Esc clears the field, with the studio search's key hints at the bottom (frame 12).
4. **Before typing:** chips Terminals · Stations · Malls · Schools, each listing that kind near the commuter when location is on, else near the middle in sight. Then Recents: the last 8 picks, places and routes (never Go here trips), kept on this phone only, each with ✕ ("Remove from recent"), and "Clear" on the group's header (frame 2).
5. **Results in four groups**, in this order: Routes, Hintuans & stations, Places, Areas & streets. Up to 3 rows a group, then "View all (N)". A row: a 24 icon, the name, "kind · area" under it (frame 3).
6. **Routes are searchable** (new): found by their signboard ends; the row's name is the ends ("Cubao – Divisoria") with "Jeep · 2 directions" under it.
7. **The typed letters are bold**, the rest regular, in the name and in the area words.
8. **One OpenStreetMap credit**, "Places, areas and streets © OpenStreetMap contributors", under the last OpenStreetMap group, never on each row.
9. **Loading:** Para's own groups show at once (the published map is on the phone); the OpenStreetMap groups show 3 skeleton rows until their files arrive. A failed file: "Places couldn’t load. Check your connection." with Try again, Para's groups staying (frame 4b).
10. **No match:** "No place called “xyz” yet", one hint line, and the chips stay (frame 4a).
11. **Location off:** a white pill under the field, "Location is off. Search still works. Turn on"; it never blocks the search (frame 5).
12. **One place card for every pick**, a Para hotspot included: a pin with the name on the map, then the card: name (20 bold), "kind · area", a full-width purple "Go here", then Routes near here grouped by hintuan, each with its distance and the routes that stop there. ✕ goes back to the results with the text kept (frame 6).
13. **A route row opens today's RouteCard** as it is, the same cards a tap on the route's line opens, with "‹ Results" at the sheet's top left back to the list; the field hides while the card is open (frame 7).

**Go here** (in the launch now; it was paused)

14. **From/To box:** From is "Your location", To is the picked place, ⇅ swaps them (frame 8).
15. **Options ranked** as `one-ride-options.ts` already does: total walk, then ride length, then name. Reach 600 m each way, widening to 1 km only when nothing fits, said so in a pale note (frame 8b).
16. **Best 5, then "More ways (N)".**
17. **Each row:** mode and direction, signboard, both walks in words, the fare at the right. The fare is the fare for the ride's length, shown once the full line is read, from the trip card's own rule (`pickedFareFor`), never a copy. No ride length on the rows. A train line or the EDSA Carousel counts as one ride, its station as the hintuan.
18. **Location off:** Para's own sentence first, "Start from where you are?", then the browser's prompt. Declined, From is empty and the commuter searches a start; the map's centre is never a start (frames 9a, 9b).
19. **None:** "No one-ride way there yet", one line on why, and the nearest Para places to the destination (frame 10).
20. **A picked option opens its trip** (frame 11): the walks as dashed straight lines (text/secondary, 3 wide, 2 on and 6 off, round caps, a white halo), "About N m in a straight line", "Open in your maps app" for the walk to board only (Android `geo:`, iPhone Apple Maps, a computer openstreetmap.org; never Google), "Other routes for this ride", "Re-plan from here". A walking icon from the Temaki set.
21. **Nothing about a trip is kept** on a reload.
22. **The walking router stays parked:** Go here's walks are straight lines.

## What exists today, and what changes

| Part | Today | After |
| --- | --- | --- |
| Where the field sits | `app/public-map/place-search-bar.tsx`: a card over the top of the map; hidden on a phone while a card is open; the wide map's cards start under it (`--sheet-float-top`, `sheet-top-under-search.ts`) | In the idle sheet's head on a phone, at the top of the docked panel on a wide map, the cards still starting under it there (`--sheet-float-top`, new values). The floating bar and `--search-drop` go |
| The field | The design system's `TextField`, label "Search places" | A new `CommuterSearchField` (Rest, Focused, Typing), still a combobox |
| Nothing typed | Nothing | Chips and Recents |
| Results | One flat list (`PlaceSearchResults`): Para places, areas, landmarks, streets, `MAX_RESULTS` 8 | Four groups, 3 each and "View all (N)", bold matches, skeletons |
| Routes | Not searchable | A Routes group, from a new pure matcher |
| A pick | A Para place opens its HintuanCard; a landmark lists its routes near here under the field (`RoutesNearHere`); an area is outlined; a street fits the camera | Every pick opens the place card |
| Go here | "Go here" on each row of a landmark's routes near here: opens that hintuan's routes, and a route picked there opens its trip with its end picked (`useCardCamera`'s `goHere`, place search ticket 07) | One "Go here" on the place card, opening the options list. Ticket 07's row buttons go |
| One-ride options | Built, logic only (`routes/model/one-ride-options.ts`, 2026-12-10) | Shown, with fares |
| Walk words and the maps link | Built, logic only (`walk-words.ts`, `maps-app-link.ts`) | Shown on the Go here trip |

A tap on a hotspot on the map still opens its HintuanCard: only search picks open the place card.

## What the studio keeps

The studio no longer draws `PlaceSearch`; it has its own search (`features/studio/maps/`: `StudioSearch`, its groups, scope chips, recents, key hints). It reads these from `routes/search/`, which must keep working unchanged:

- `use-search-rows.ts` (with its `limits`), `search-rows.ts` (the `SearchRow` union, `rowKey`, `boxToOpen`, `LANDMARK_KIND_LABEL`, `MAX_RESULTS`);
- the sources: `use-landmarks.ts`, `use-areas.ts`, `use-streets.ts`, `street-*.ts`, `spot-source.ts`, `use-area-boundary.ts`, `area-boundary.tsx`;
- `search-source-notes.tsx`, `cross-icon.tsx`, `street-credit.tsx`;
- `routes/model/place-search.ts`, `landmark-search.ts`, `area-search.ts`, `para-place-names.ts`.

Commuter-only, free to change: `place-search.tsx`, `use-place-search.ts`, `place-search-results.tsx`, `search-row-content.tsx`, `routes-near-here.tsx`, `search-announcement.ts`, and `app/public-map/place-search-bar.tsx`.

Rules for every ticket:

- **The `SearchRow` union stays as it is.** Route matches are a list of their own beside it, so the studio's exhaustive switches (`groupOf`, `searchRowFacts`, `recentSearchOf`) need no new case.
- **The studio's look and behaviour don't change.** Its stories and `tests/unit/studio-search-*-test.mjs` stay green untouched.
- **Parts both searches draw move down, never get copied.** The Figma reuses the studio search's row, group header, key hints and icons, and the commuter needs its bold match and its recents' storage. The public page can't import the studio, so ticket 02 moves those to `routes/search/` (`git mv` for whole files, extracted where a file keeps the rest; no behaviour change), and the studio imports them from there.

## Risks

- **Bundle budgets** (`scripts/checks/check-build.mjs`, `scripts/checks/build-weight.mjs`). The `shared` chunk must stay under 80 kB gzipped, and MapLibre, React, Zod and `shared` together under 420 kB, which staging is close to. `vite.config.ts` keeps search out of `shared` with one exclusion regex: every file under `routes/search/` and a named list of models (`place-search`, `area-search`, `typo-table`, `landmark-search`, `para-place-names`, `directions-at`). Any new model file that the opening code and a lazy chunk both import lands in `shared`.
  - Put new search code under `routes/search/`, or add its model file to the regex in the same pull request.
  - The resting field shows on the first screen now, not after a lazy load. Keep it a small component that imports no search code, and load the search (rows, sources, chips, recents) on first focus. Each search ticket's PR says the `shared` and opening weights before and after (the build prints them).
  - Go here loads as a lazy chunk on its first "Go here" (`app/public-map/lazy-parts.ts`), with `one-ride-options.ts` and its helpers.
- **No TanStack Query on the public page.** Search and Go here read only the published map and the OpenStreetMap files, through the existing readers and hooks. `check-build.mjs` fails a build that carries TanStack Query to `/`.
- **Long files** (`scripts/checks/long-files-baseline.json`; each file may not pass its baseline, and the list only shrinks). New wiring goes in new files of 150 lines or less (`check:long-files` fails CI; it does not run on this PC). On staging today:

  | File | Baseline | Now | Room |
  | --- | --- | --- | --- |
  | `app/public-map/public-map-app.tsx` | 343 | 343 | none: it may only shrink |
  | `routes/search/use-place-search.ts` | 162 | 161 | 1 line |
  | `routes/map/use-card-camera.ts` | 326 | 296 | 30 lines |
  | `shared/ui/bottom-sheet.tsx` | 394 | 385 | 9 lines |

- **The sheet's new height.** "56 from the top" is no snap the sheets have today (`Snap` is `low`, `full` or a number; full leaves 24 under the safe area). The idle state is two different sheets, NearbySheet (a `BottomSheet`) and ExploreCards (its own sheet, `use-explore-sheet.ts`), and both need the field and the rise. Ticket 01 does this without changing `bottom-sheet.tsx` (a `header` slot and a numeric snap already exist).
- **The old bar's CSS variables.** Both are set only by `sheet-top-under-search.ts`.
  - `--sheet-float-top` is read by `shared/ui/bottom-sheet.tsx`'s `corner` and `dock` kinds (which the studio's sheets use too, never setting it) and set by hand in three stories. It stays: on a wide map the field stays at the panel's top over an open card (open question 13), so ticket 01 keeps setting it, as one static class, to the field's height there.
  - `--search-drop` is read by `map-credits-dock.tsx`, `map-view-corner.tsx` and `styles/map-frame.css`, and set by no story. With no bar over a phone's map it has nothing to do: ticket 01 stops setting it (its readers fall back to 0), and ticket 09 takes the readers out, with a check that the studio's map corners are unchanged.
- **Area words.** The rows and the place card say "kind · area" ("Hintuan · Cubao, Quezon City"). Hotspots and landmarks carry no area today; the area index has each area's box and parent but no outline. Ticket 05 works it out on the phone, an approximation near borders (open question 6). It names a barangay and a city, never a street, though frame 3 draws one street name in a hintuan's words.
- **The suites.** `tests/e2e/phone-test.mjs` and `loop-test.mjs` (about line 681, "Escape in place search over a place's card") find the field as the combobox "Search places". Both, and the suites' check for a search build, read the page root's flag `data-place-search="on"` (`public-map-app.tsx`), which must stay. Ticket 01 updates the field's name in both; the suites run on CI only.
- **Releases.** Each ticket merges into `staging` alone; a release to `main` in the middle would show a half-built search. Open question 1.
- **Privacy.** Recents are a list of places picked, kept on the phone (`localStorage`). They never leave it (ADR 0004), but the privacy page should say so (Launch v1 ticket 02).
- **ADR 0014** (proposed, not accepted) would cut the index into tiles. Route search and Go here read the whole index, as the hotspots and lines do today; if 0014 is accepted, they move with the rest.

## Accessibility

- **The field** is a combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`), named "Search" (frame 1's note). Focus stays in it while the arrows move.
- **Groups:** one listbox, each group a `role="group"` labelled by its heading. ↑↓ skip the headings; a screen reader hears the group and the place in it ("Routes, 1 of 4"). "View all (N)" is a button after its group's rows.
- **Live regions,** polite: the result count, "No place called “xyz” yet", a failed file, "No one-ride way there yet", and Go here's count with its widening ("2 ways, walks up to 1 km"). The list is `aria-busy` while the OpenStreetMap groups load.
- **Recents' ✕** is a button named "Remove from recent: {name}"; "Clear" says what it clears. Each says what it did in the live region, as the studio's recents do.
- **Focus return:**
  - Cancel and Esc give focus back to the field at rest.
  - The place card's ✕ and "‹ Results" return focus to the row that opened them.
  - The location ask (frame 9a) takes focus to its heading; Esc is "Pick a start instead".
  - A sheet that opens over the map traps focus as cards do today, and gives it back on close.
- **Map-only things in text:** the place pin's name is the card's heading; the trip's dashed walks are the card's walk lines; the S, H and E marks are the card's steps.
- **Colour is never the only signal:** a route row names its mode in words ("Jeep"), and a mode icon has a name for a screen reader.
- **Keyboard:** everything works with a keyboard on a wide map; the key hints (frame 12) say how.

## Tickets

Each is one pull request into `staging`, built by Opus unless it says otherwise, reviewed by another Opus session. Search first, then Go here.

| # | Ticket | Status | Blocked by | Story | ds-reviewer |
| --- | --- | --- | --- | --- | --- |
| 01 | [The field in the sheet and the desktop panel](issues/01-field-in-the-sheet.md) | ready-for-agent | – | Yes | Yes |
| 02 | [Move the studio search's shared parts down to `routes/search`](issues/02-move-shared-search-parts.md) (Sonnet: a move, no behaviour change) | ready-for-agent | – | Moved stories only | No |
| 03 | [Before typing: chips and recents](issues/03-chips-and-recents.md) | ready-for-agent | 01, 02 | Yes | Yes |
| 04 | [Routes in search](issues/04-routes-in-search.md) (the matcher; its rows come with 06) | ready-for-agent | – | No (pure) | No |
| 05 | [Area words for a row](issues/05-area-words.md) (open question 6 may change its source) | ready-for-agent | – | No (pure) | No |
| 06 | [Grouped results](issues/06-grouped-results.md) | built (branch claude/commuter-search-06-grouped) | 01, 02, 03, 04, 05 | Yes | Yes |
| 07 | [Search states: loading, failed, no match, location off](issues/07-search-states.md) | built (branch claude/commuter-search-07-states) | 06 | Yes | Yes |
| 08 | [One place card](issues/08-place-card.md) | built (branch claude/commuter-search-08-place-card) | 03, 05, 06 | Yes | Yes |
| 09 | [Remove the old search bar's `--search-drop`](issues/09-remove-search-drop.md) (a refactor: three readers; `--sheet-float-top` stays) | ready-for-agent | 01 | No (no story sets it) | No |
| GH 02 | [Go here: the options list](../go-here/issues/02-options-list.md) | ready-for-agent | 08 | Yes | Yes |
| GH 05 | [Go here: honest walking (the dashed walks, the maps link)](../go-here/issues/05-honest-walking.md) | ready-for-agent | – | Yes | Yes |
| GH 11 | [Go here: the trip from an option](../go-here/issues/11-go-here-trip.md) | ready-for-agent | GH 02, GH 05 | Yes | Yes |
| GH 03 | [Go here: other routes for this ride](../go-here/issues/03-other-routes-for-this-ride.md) | ready-for-agent | GH 11 | Updated | No |
| GH 04 | [Go here: re-plan from here](../go-here/issues/04-replan-from-here.md) | ready-for-agent | GH 11 | Updated | No |
| GH 10 | [Go here with location off: the ask and a picked start](../go-here/issues/10-location-off-and-picked-start.md) | ready-for-agent | GH 02, 03, 06 | Yes | Yes |

Go here's ticket 01 (finding and ranking) is built (2026-12-10). Its Phase 2 (06, 07: the get-off countdown and reminder) and its later items (08, 09) stay after launch.

**What can run side by side** (at most about four builders; no two edit the same file at once):

- **01** owns `app/public-map/` and the first cards' sheets, and adds `routes/search/commuter-search-field.tsx`.
- **02** moves files from `studio/maps/` into `routes/search/`.
- **04** adds `routes/search/route-search.ts`; **05** adds `routes/search/area-words.ts`.
- **GH 05** owns `routes/map/go-here-walks*` and `routes/cards/open-in-maps-link.tsx`.

01, 02, 04 and 05 all add to `routes/search/`, but each only new files, and none edits another's. The one shared file is `routes/search/use-place-search.ts`, which only 01 may change in that wave. Then 03, 06, 07 and 08 in order, since they change the same search files; 09 any time after 01 (it touches `map-credits-dock.tsx`, `map-view-corner.tsx`, `map-frame.css` and `sheet-top-under-search.ts`, none of which 03 to 08 change). Then the Go here tickets.

## Open questions: answered (the owner, 2026-12-22)

Not on the Figma page or in the decisions above. The owner approved every recommendation below on 2026-12-22: build them as written.

1. **Releases while it is half-built.** Recommended: no release of `staging` to `main` between ticket 01 and ticket 08, and none between GH 02 and GH 11, so commuters never see half a flow. The other way is a build flag (`VITE_COMMUTER_SEARCH`, `VITE_GO_HERE`), which keeps two code paths alive for a while.
2. **"View all (N)": what it opens.** Recommended: that group alone in the sheet, up to 40 rows (as the studio's chips list), with "‹" back to all groups and the text kept.
3. **A chip tapped: what shows.** Recommended: the chip shows as picked, and the list below is that kind nearest first, up to 40 rows, each with its distance. Tapping it again, or typing, lets it go. Stations are Para's rail and Carousel stations and OpenStreetMap's stations together; Schools are schools and universities.
4. **The routes near the place card: 500 m or 600 m.** Frame 6's note says 600 m; today's routes near a landmark use 500 m (`NEAR_HERE_M`). Recommended: 600 m, the same as Go here's reach.
5. **An area or a street picked.** Today an area is outlined on the map, with "Hide boundary", and a street fits the camera. Recommended: keep the outline and the fitted camera under the place card, and drop "Hide boundary": the card's ✕ takes the outline away.
6. **Where the area words come from.** Recommended for launch: worked out on the phone from the area index the search already reads, the smallest barangay whose box holds the point, then its city. It can name the wrong barangay near a border. The exact way, polygons at build time written into the landmark file and the published index, is a publish format change of its own, after launch.
7. **The first card with Routes near on show.** The Figma draws the field over Ways to explore (FirstCard). Recommended: the same field tops the Routes near sheet, as both are the first card.
8. **A route with no signboard text.** Most routes now have only a signboard picture (CONTEXT.md, Signboard). Recommended: an option row and the trip leave out the "Signboard: …" line when there is no text, and never show the picture there.
9. **Where the walking icon goes.** Frames 8 and 11 have no icon; the owner chose Temaki's. Recommended: before "Walk … to board" on each option row, and on the trip card's two walk steps beside their words. It is added to the Figma file's Icons first, then to the code.
10. **Re-plan from here with location off.** Recommended: it runs the location ask (frame 9a), and with a refusal, the picked start (frame 9b).
11. **Routes near's street walk.** With nothing open, a route near's walk follows the streets (`geo/street-walk.ts`), while Go here's walks are straight dashed lines (decision 22). Recommended: keep the two as decided for launch; the map then shows two walk looks for two features.
12. **The Go here trip's ✕** (frame 11 draws it, and doesn't say where it leads). Recommended: it closes Go here, back to the place card. "Other routes for this ride" is the way back to the list.
13. **A wide map with a card open: does the field stay at the panel's top?** Frame 7 hides the field under a card on a phone; frame 12 doesn't draw a card on a wide map. Recommended: on a wide map the field stays at the panel's top, over the card, as the bar stays over the cards today.

## Comments
