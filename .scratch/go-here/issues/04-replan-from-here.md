# 04: Re-plan from here

Status: ready-for-agent after 11
Type: task
Blocked by: 11. Open question 10 in `../../commuter-search/README.md` (location off), recommended answer assumed.
Design: frame 11 (Figma `5385:2707`): "Re-plan from here", a plain row with a chevron.

## What to build

- **The row.** On the Go here trip (ticket 11), "Re-plan from here" sets From to where the commuter is now and runs ticket 01 again for the same To, then shows the options list (ticket 02). The position is read in the handler, never during render.
- **A picked start replaced.** It works the same when From was a picked start (ticket 10) or swapped: From becomes "Your location".
- **Without a position.** With location off or no fix it runs the location ask (frame 9a, ticket 10), then a picked start if refused (open question 10). It never plans from an old position or the map's centre.

## Acceptance checks

- A story of the row.
- **e2e** (CI):
  - with the position moved after opening a trip, re-plan lists the options from the new position;
  - with location then turned off, the ask shows.
- CI green.

## Files likely touched

The Go here trip card and `use-go-here.ts` (tickets 11 and 02).

## Comments

2026-12-21: rewritten from the owner's approved Figma (frame 11).
