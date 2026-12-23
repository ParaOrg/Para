# 11: The trip from an option

Status: built by the pull request for branch claude/go-here-11-trip
Type: task
Blocked by: 02, 05. Open questions 8, 9 and 12 in `../../commuter-search/README.md`, recommended answers assumed.
Design: frame 11 (Figma `5385:2707`, [open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)).

## What to build

An option picked on the list (ticket 02) opens its trip.

**On the map:**
- The direction drawn as a picked ride, as when a commuter picks a start and an end on the route card: the stretch between the two hintuans lit, through the same code path (`useRideTo`'s picks, `RouteCardLayer`).
- S at the start, E at the place, and the two hintuans marked with their labels: "Board: Aurora Blvd – Cubao", "Get off: España Blvd – UST".
- The two walks as ticket 05's dashed lines.
- The camera fits the whole trip, walks included, clear of the card.

**The card** (a sheet, `routes/cards/go-here-trip.tsx`):
- **Header:**
  - the mode icon and "Jeep · Cubao to Divisoria";
  - under it, "Signboard: CUBAO – DIVISORIA via España · ₱13", the signboard part left out with no text (open question 8);
  - ✕ closes the trip and Go here, back to the place card (open question 12).
- **Three steps:**
  - S: "Walk to Aurora Blvd – Cubao", "About 180 m in a straight line".
  - H: "Ride to España Blvd – UST", "Get off at the hintuan after Lacson Ave": the hintuan before the stop on the trip's timeline. With none between, the line is left out. A train's or the Carousel's stop is a "station", the ferry's a "ferry terminal", a terminal a "terminal". The line is also left out where the stop before is another box of the same place: its name would come too soon.
  - E: "Walk to UST España", "About 90 m in a straight line".
- "Open in your maps app" (ticket 05), for the walk to board.
- Two plain rows with chevrons: "Other routes for this ride" (ticket 03) and "Re-plan from here" (ticket 04). Each is drawn only once its ticket lands, never dead.
- The fare is the row's own (ticket 02's `option-fare.ts`), not worked out again.

**Nothing kept** on a reload.

**What goes:** the walk line the trip card shows for a landmark goal (`walkToLandmark` in `use-card-camera.ts`), if commuter search 08 has not removed it already.

## Acceptance checks

- **Stories:**
  - a jeep trip;
  - a train trip;
  - no hintuan between;
  - a long name;
  - no signboard text.
- **Unit check** for the "Get off at the hintuan after …" words from a timeline (`tests/unit/go-here-steps-test.mjs`).
- **e2e** (CI):
  - an option opens its trip with the ride lit, both dashed walks and the three steps;
  - the maps link's `href` for a desktop browser is openstreetmap.org's;
  - ✕ returns to the place card;
  - a reload starts from the map.
- Screen reader: the steps are a list; the walks are said in words (the map's dashed lines are not the only way to know them).
- A ds-reviewer PASS; CI green.

## Files likely touched

New: `src/features/routes/cards/go-here-trip.tsx`, `go-here-step-list.tsx`, `go-here-steps.ts`, their stories, `tests/unit/go-here-steps-test.mjs`. Changed: `use-go-here.ts`, `app/public-map` wiring in a new file (`public-map-app.tsx` may not grow), `tests/e2e/phone-test.mjs`.

## Comments

2026-12-23, the owner:

- **The trip opens as tall as its whole card,** as frame 11 draws it, where the map has room; else as tall as a trip's sheet goes, the strip of map under the back button kept. The camera takes the ride in over it. Every other trip still opens at the middle.
- **The four name tags may overlap** where two places are close: they stay so for launch.

2026-12-23: **the ride is lit from box to box.** The two hintuans stay marked where the walks are shortest, and the ride is cut at those very boxes (`isExactBox` in `ride.ts`), where a trip card's row rides on to the last box of its place. The fare follows, so in rare pairs it is one step away from the trip card's.

**Data to fix, not code.** These boxes are drawn so large that their middle, where the mark goes, is 200 m or more from the line's stop in them:

- **Remedios** (429 m across): a mark up to 230 m off the ride, on ten directions or so, among them SM Fairview → Buendia, S. Palay → PITX, MCU → Pasay Road and Cubao → Remedios.
- **TM. Kalaw** (595 m across): up to 286 m, on TM. Kalaw → Proj 6, Proj 6 → TM. Kalaw and Baclaran → Divisoria.

**Left as it is:** a full line that fails while the phone stays online (a server's error) is not asked for again until Go here is opened again; its fare stays blank meanwhile. The map's own lines are the same: Para has no retry of its own for a line. One that fails offline is asked for again as the connection returns.
