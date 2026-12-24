# Go here

Status: in the launch (the owner, 2026-12-21). Ticket 01 is built (2026-12-10); Phase 1's other tickets are ready-for-agent from the owner's approved Figma. Phase 2 (the get-off reminder) and the later items stay after launch. The owner first approved "Go here" on 2026-11-10 (Q113 to Q117 and Q119, all as recommended).

**The launch plan** is [`../commuter-search/`](../commuter-search/README.md): the search, the place card that holds "Go here", the build order and the open questions. The design is Figma `MGPQFPjemLbzjNqAI5Ny4D`, page "Proposal: Commuter search", node `5385:2707`, frames 8 to 11 ([open](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/Para-Po?node-id=5385-2707)).

A commuter searches a place and asks Para how to get there on one ride, then rides it with Para's help. It grows from place search's ticket 07, "Go here" from a landmark's routes near here (`.scratch/place-search/`, merged for 0.4.1), which the place card replaces (commuter search ticket 08).

Words as in `CONTEXT.md`.
- **Option**: one way to get there on one ride, as the owner calls it. One direction, a hintuan to board at and one to get off at.
- **Walk to board**: from the commuter to the boarding hintuan.
- **Walk from your stop**: from the hintuan where they get off to the place.

## What Para has today

- **Place search** finds Para's places, OpenStreetMap landmarks, areas and streets (`.scratch/place-search/`).
- **"Go here" on a landmark** (ticket 07 there):
  - opens a hintuan's routes;
  - a route picked there opens its trip with its end picked at its hintuan nearest the landmark;
  - the trip card says "About N m to …, in a straight line".
- **The trip card** prices a ride between a start and an end (`useRideTo`, `pickedFareFor`), and its "Other routes" lists routes sharing an end (Q146).
- **One-ride options** are found and ranked (ticket 01, `routes/model/one-ride-options.ts`); a walk's words and the maps link are built (ticket 05's logic).
- **The published index** (`/data/index.v6.json`) holds what one-ride options need:
  - every direction's simplified line (`overview`) and its length;
  - every hotspot's point;
  - the order each direction passes its hotspots (`links`: `stop_sequence`).

  The full lines are separate files, fetched per direction.
- **The commuter's position** comes from the locator, only while the page is open and location is on.

## In the launch (owner, 2026-12-21)

Go here was paused until after launch earlier on 2026-12-21; the owner brought it back into the launch the same day, with the commuter search's Figma.

**The owner's answers to the questions below:**

1. **Walking reach:** 600 m each way, widening to 1 km only when nothing is within 600 m, said so on the list.
2. **Location off:** ask once, else the commuter picks a start with the same search. Never the map's centre.
3. **How many:** the best 5, the rest behind "More ways (N)".
4. **The maps app:** the phone's own: Android's `geo:` link, iPhone's Apple Maps, openstreetmap.org on a computer. No Google.

**The new answers** (the Figma proposal's open questions):

- **The fare on each option** is the fare for the ride's length, shown once the full line is read, from the trip card's own rule (`pickedFareFor`). No ride length on the rows. This answers question 5.
- **"Open in your maps app"** is for the walk to board only.
- **A train line or the EDSA Carousel** counts as one ride, its station as the hintuan.
- **Location off:** Para's own sentence first ("Start from where you are?"), then the browser's prompt.
- **A walking icon** from the Temaki set.
- **Nothing about a trip is kept** on a reload. This answers question 7.
- **The walks stay straight lines:** the walking router is parked until after launch. Changed 2026-12-23 (the owner): on an open trip they follow the streets the map has loaded, where the phone finds a way (ticket 05). The list stays straight.

**Not in the launch:**
- the footbridge hint (in 116 below): not in the approved design, and its data isn't built;
- Phase 2, the get-off reminder: question 6 stays open until then;
- 119, options with a change of ride, and real walks.

## Phase 1

### 113: Go here from any searched place

From a searched place (a Para place or a landmark), "Go here" lists every one-ride option from where the commuter is, ranked by least walking.
- **The start** is the commuter's position. With location off, Para asks once, then the commuter picks a start (answer 2).
- **The options** are every direction that passes a hintuan within walking reach of the start (answer 1) and, later along the same direction (by `stop_sequence`), a hintuan within walking reach of the place.
  - One option per direction: its best pair, least total walk.
  - A loop counts its order round from its tip.
- **Ranked by total walk** (to board + from your stop), straight-line, then by ride length, then name.
- **Each row** shows the route (its mode and the direction's name), its signboard, the walk to board, the walk from your stop, and the fare for the ride's length once its full line is read.
- **A row picked** opens its trip with the start and the end already picked, and the walks shown (116).
- **None:** "No one-ride way there yet", with the places nearest to it that one ride does go to from the start, so the commuter is never left with nothing.

### 114: Other routes for this ride

- **On the Go here trip:** a row, "Other routes for this ride", back to the options for the same start and place (frame 11).
- The trip card's own "Other routes" (Q146) is unchanged.

### 115: Re-plan from here

- **A row on the Go here trip:** the options again, from where the commuter is now (they walked to another corner, or the jeep took a turn).
- **Same rules** as 113, the same place.

### 116: Honest walking

Every walk in Go here says what Para knows and no more:
- **On the map:** a dashed line for each walk (to board, from your stop): along the streets where the phone finds a way, else straight.
- **On the card:** "N min walk · N m" along the streets, "About N m in a straight line" when it is straight.
- **"Open in your maps app":** hands the walk to board to the phone's own maps for a real path.
  - Android: a `geo:` link; iPhone: `maps://`, Apple Maps.
  - On a computer, the link opens openstreetmap.org's directions.
  - No Google API, no public router at runtime; the phone's app is the commuter's choice (answer 4).
- **The footbridge hint** (footbridges ticket 04, folded in here), after launch: when a straight walk crosses a major road, the card names the nearest footbridge over it within about 300 m. "Cross Commonwealth Ave by the footbridge 120 m north (elevator)", or "no footbridge mapped nearby".

## Phase 2 (after launch)

### 117: A get-off reminder while Para is open

- **What it says.** While a trip from Go here is open and location is on, Para counts down to the commuter's stop: "2 hintuans to go", then "Bababa ka na sa susunod".
  - It counts by hintuans when the line has them between, and by distance when it hasn't.
  - Optional vibration.
- **Limits.** Only while Para is open. No reminder with the phone locked; Para has no background service on the web (Q6).

## Later: 119

Each is designed twice before it is built (two designs side by side, their costs, a recommendation). Phones read only published files (ADR 0001).

- **A hintuan graph built at publish time.**
  - Hintuans as nodes, rides along a direction and short walks between nearby hintuans as edges.
  - Searched with Dijkstra, one transfer first. Published as a file the phone reads, for options with a change of ride.
- **Real walks precomputed at publish time.**
  - Walking paths from OpenStreetMap's footways, crossings and footbridges, between each hintuan and what is near it, published as files.
  - The straight lines and the "open in your maps app" button stay until then.
  - Footbridges' ticket 05 (the walking graph in the browser) is this item's other design.

## Tickets

In the launch's build order, after the commuter search's tickets 01 to 08 (`../commuter-search/README.md`, Tickets).

| # | Ticket | Phase | Status | Blocked by |
| --- | --- | --- | --- | --- |
| 01 | [One-ride options: finding and ranking](issues/01-one-ride-options.md) | 1 (113) | resolved (built 2026-12-10; the fare moved to 02) | – |
| 02 | [The options list](issues/02-options-list.md) | 1 (113) | built by the pull request for branch claude/go-here-02-options | commuter search 08 |
| 05 | [Honest walking](issues/05-honest-walking.md): the dashed walks, the maps link; the footbridge hint after launch | 1 (116) | built by #1614 | – |
| 11 | [The trip from an option](issues/11-go-here-trip.md) | 1 (113, 116) | built by the pull request for branch claude/go-here-11-trip | 02, 05 |
| 03 | [Other routes for this ride](issues/03-other-routes-for-this-ride.md) | 1 (114) | built by the pull request for branch claude/go-here-03-other-routes-row | 11 |
| 04 | [Re-plan from here](issues/04-replan-from-here.md) | 1 (115) | built by the pull request for branch claude/go-here-04-replan-row | 11 |
| 10 | [Location off: the ask and a picked start](issues/10-location-off-and-picked-start.md) | 1 (113) | built by the pull request for branch claude/go-here-10-location-off | 02, commuter search 03 and 06 |
| 06 | [The get-off countdown](issues/06-get-off-countdown.md) | 2 (117) | ready-for-agent | 01, and the launch |
| 07 | [The get-off reminder](issues/07-get-off-reminder.md) | 2 (117) | needs-info (the owner's design) | 06, and the launch |
| 08 | [A hintuan graph, one transfer: design it twice](issues/08-hintuan-graph.md) | later (119) | research |
| 09 | [Real walks at publish time: design it twice](issues/09-published-walks.md) | later (119) | research |

## Owner designs first

Never made up. Items 1 to 6 are designed in the commuter search's Figma (`5385:2707`): 1 in frame 6, 2 in frames 8 to 10, 3 and 4 in frame 11 (the footbridge hint excepted), 5 and 6 in frame 11. Still to design:

- (3) The footbridge hint on the trip (after launch).
- (7) The get-off reminder (07): banner, sheet or card; the countdown's words in Filipino and English; the vibration's setting.
- (8) Options with a change of ride (119): how a transfer reads in a row and on the map.

Not drawn on the Figma page, and asked in `../commuter-search/README.md` (open questions 8 to 12): a route with no signboard text, where the walking icon goes, re-plan with location off, the trip's ✕.

## Questions for the owner (each with a recommendation)

Answered on 2026-12-21: 1 to 5 and 7, as "In the launch" above says. Still open, for Phase 2:

- (6) **The get-off reminder: words and vibration?** Recommended: "2 hintuans to go", then "Bababa ka na sa susunod" (Taglish, as the owner wrote it). Vibration off until the commuter turns it on, as some ride with the phone in a pocket. Only while Para is open, said so the first time.
