# 02: The switches on the route card, and the library

Status: resolved
Type: task
Blocked by: 01

Read `../spec.md` first. Design: frames 7a (`5485:10213`), 7b (`5485:10315`), 7c (`5485:10417`), 7d (`5488:11801`), 7e (`5488:11865`), 7f (`5488:12073`). Words and look follow the frames, without 7c's and 7d's Replace picture.

## The route card (7a, 7f)

- For the way on show: the signboards that are on, in the order commuters see them, then those offered because the way passes their hotspot. The ways are named as the studio names them today.
- A switch saves to the editor's own draft, on top of what the draft holds, as adding and removing do now. Two quick presses lose nothing. A failure puts the switch back and says so.
- Order: by dragging, and by keyboard. Today's "earlier" must stay possible without a mouse.
- Pointing at or focusing one shows its board over its hotspot on the map.
- All signboards opens the library; from there any board can be switched on for this way, whatever it passes. Add a signboard opens a new one and switches it on when saved.
- A listed file the library does not know still shows, and can be switched off.
- While the library or the draft is read, or when either can't be: say so, and let nothing be switched.
- If the library's tables are not in the database yet, the card works as it does today.

## The library (7b to 7e)

- Search by name or hotspot; All, and No hotspot yet. Each row: picture, name, hotspots, how many routes list it. The map shows the boards at their hotspots.
- One signboard: name, hotspots (from the list or picked on the map), the routes and ways that list it.
- Adding: only SVG, cleaned as today, dropped or picked. The same picture offers the one that is there.
- Taking one out asks first.
- Loading, empty, failed and no match. Keyboard, focus and names. Phone widths.

## Done

Stories, unit checks and a browser suite for the switches, the draft and the library. No studio code on the public or contributor page. `npm run check` passes.

## Answer

The card's switches, the library and its signboard pages are in `src/features/studio/signboards/`; reading and writing are in `src/features/studio/data/`. ADR 0022 records the decision. Without the tables the studio works as it did.

Where the frames were silent:

- A signboard is offered, and its hotspots picked, by place: every hotspot people call by one name counts as one.
  The studio calls that place an area (studio redesign, ticket 13).
- The list puts first the signboards most routes show, then goes by name.
- From the library, a board is switched on for the open way on its own page.
- Edit route's upload goes once the library is in place: a picture is added to the library first.
- On a phone the library covers the screen, and Back goes one step.
- Pointing at a row never moves the map, so a board whose hotspot is out of view is not seen.
