# 03: Other routes for this ride

Status: built by the pull request for branch claude/go-here-03-other-routes-row
Type: task
Blocked by: 11
Design: frame 11 (Figma `5385:2707`): "Other routes for this ride", a plain row with a chevron.

## What to build

- **Where.** On the Go here trip (ticket 11), "Other routes for this ride" is a plain row with a chevron.
- **What it does.**
  - It goes back to the options list for the same From and To, as it was: the same order, "More ways" open if it was, scrolled to the option the trip came from, focus on that row.
  - It does not search again; "Re-plan from here" (ticket 04) does.
- **Elsewhere.** The trip card's own "Other routes" (`otherRoutesFrom`, `TimelineRouteDetailCard`) is unchanged. The approved design makes this a row of the Go here trip, not a new filling of that list, so the earlier plan to fill it with a ride's options is dropped.

## Acceptance checks

- A story of the Go here trip with the row.
- **e2e** (CI): from an option's trip, the row returns to the list with the same order and focus on the row.
- CI green.

## Files likely touched

The Go here trip card and `use-go-here.ts` (tickets 11 and 02).

## Comments

2026-12-21: rewritten from the owner's approved Figma (frame 11): a row that goes back to the list, not a filling of the trip card's "Other routes".

2026-12-23: built. The row does what the back button does, so there is one way back to the list and one place it lands: the list was kept behind the trip, never searched again. For the owner: a trip opens at the middle of the map, as every trip does, and on a small phone the last rows stand at or under the screen's foot until the card is pulled up (frame 11 draws the card whole).
