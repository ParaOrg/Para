# 02: The options list

Status: built by the pull request for branch claude/go-here-02-options
Type: task
Blocked by: 01 (built), commuter search 08 (the place card's "Go here"). Open questions 1, 8 and 9 in `../../commuter-search/README.md`, recommended answers assumed.
Design: frames 8, 8b and 10 (Figma `5385:2707`, [open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)); the parts `FromToBox` and `GoHereOption`.

## What to build

**Go here on the place card** opens a sheet headed "Go here", with ✕, over the map. The place keeps its pin. The code loads as a lazy chunk on the first "Go here" (`app/public-map/lazy-parts.ts`), with `one-ride-options.ts` and its helpers.

**The From/To box** (`FromToBox`):
- One grey box: S "From" "Your location", E "To" the place's name.
- ⇅ on its right swaps them: the options then run from the place to where the commuter is.
- This ticket covers location on. Location off and a picked start are ticket 10.

**Under the box:** "One ride each · least walking first".

**The options:**
- `oneRideOptions(start, place, index)` (ticket 01), from the commuter's position read in the handler, never during render.
- Ranked as ticket 01 ranks them: total walk, then ride length, then name.
- **The best 5,** then a "More ways (N)" button that shows the rest.
- **Widened:** when ticket 01 says `isWidened`, a pale note on top: "No ride within 600 m. Showing walks up to 1 km."

**A row** (`GoHereOption`, frame 8):
- **First line:** the mode icon, then mode and direction, "Jeep · Cubao to Divisoria".
- **Second line:** "Signboard: CUBAO – DIVISORIA via España". Left out when the route has no signboard text (open question 8).
  - A train or the EDSA Carousel says where to board and get off instead: "Board at Araneta Center–Cubao, get off at Legarda". A train line or the Carousel is one ride; its station is the hintuan.
- **Third line:** "Walk 180 m to board · 90 m from your stop", the straight-line metres to the nearest 10 (`roundedWalkM`). The walking icon is open question 9.
- **The fare at the right,** "₱13": the fare for the ride's length, shown once the direction's full line is read.
  - Fetch the full lines for the rows on show only (`fetchLine`).
  - Price them with the trip card's own rule (`pickedFareFor` in `cards/trip-facts.ts`): a jeep by the metres between the two hintuans on the full line, a train by its two stations, the ferry free. Never a copy of the rule.
  - Until the line has come the fare is blank, never a guess. Its room is kept, unseen, so no row moves under a thumb as fares come: as wide as a fare of that ride's likely size ("₱00", or "₱00–00" where it will be a range).
  - A line that fails leaves that row's fare blank; the row still opens.
- **No ride length** on a row.

**None** (frame 10):
- "No one-ride way there yet".
- Under it: "Para has no single ride from here to {place} within 1 km of both ends. These Para places are nearest to it; tap one to plan to it instead."
- "Nearest places with a ride from here" (the owner, 2026-12-23; "… to here" when swapped, and a picked start by its name): the 3 places nearest the place asked for that **one ride does go to** from the start (the owner, 2026-12-23), each "Terminal · 2.1 km from {place}". A tap sets it as To and plans again, and always finds a way. Left out: any place within a walk (600 m) of them, the one they are at among them, and any no nearer to where they are going than they already are; with none left, only the words above.
  - By the options list's own rules (ticket 01): the same walks, the way the ride runs, no ride within one place. Swapped, the places a ride comes from.
  - With none, the plain message alone: no heading over an empty list, and no "These Para places…".

**A row picked** opens its trip (ticket 11). Until 11 lands, the existing trip with its start and end picked (`useRideTo`), as place search ticket 07 opened one.

**Nothing is kept** on a reload: no URL, no storage.

## Acceptance checks

- **Unit checks:**
  - an option's fare from a full line (a jeep by metres, a train by stations, the ferry) reusing `pickedFareFor`, in `tests/unit/option-fare-test.mjs`;
  - the nearest Para places for the none state;
  - a rail and a busway direction each come out as one option (add to `tests/unit/one-ride-options-test.mjs`).
- **Stories:**
  - 5 rows and More ways;
  - widened;
  - fares loading;
  - a fare that failed;
  - a train row;
  - none;
  - a long name.
- **e2e** (CI), with a fixed position on the made-up map:
  - a place's Go here lists options in order;
  - More ways shows the rest;
  - ⇅ swaps;
  - none shows the nearest places, and one tapped plans again.
- **Screen reader:** the live region says the count and the widening ("2 ways, walks up to 1 km"), and "No one-ride way there yet". Focus goes to the heading as the sheet opens and back to "Go here" on ✕.
- The build's guards (CI): the public page's opening weight unchanged, Go here in its own chunk. A ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/cards/go-here-sheet.tsx`, `from-to-box.tsx`, `go-here-option.tsx`, `go-here-none.tsx`, `option-fare.ts`, `use-go-here.ts`, their stories, `tests/unit/option-fare-test.mjs`.
- Changed: `src/app/public-map/lazy-parts.ts`, the place card (commuter search 08).

## Comments

2026-12-21: rewritten from the owner's approved Figma (frames 8, 8b, 10). The fare part of ticket 01 is built here.

2026-12-23: built. Where the frames and the ticket were silent:
- With location off the place's card has no "Go here" until ticket 10.
- The sheet opens at once at the raised height; its search, list and fares are the lazy chunk, behind "Still loading — your connection seems slow".
- A way opens its trip over the list; the trip's Back returns to the list as it was left, and ✕ or Back from the list to the place's card.
- Swapped with no ride, the words turn round: "from {place} to here", "tap one to plan from it instead".
- Three directions on the published map have signboard text today (UP - Ikot, and Cubao – Cogeo both ways), so every other jeep's or bus's row shows no "Signboard" line. A bus, a UV or an e-jeepney has no fare rule, so its fare stays blank.
- Two ways with one title in the list each add what their route goes via; Welcom Rotonda – Project 2 & 3 is on the map as two routes with no via, and still reads alike.
- A direction is never offered from a box of the place it ends at, or to one of the place it leaves: the trip has only its End and Start for those, and would open backwards. Rides between two boxes of one place are left out too.
- A tap on the map, a route's line included, goes back from Go here to the place's card.
