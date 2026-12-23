# 04: Re-plan from here

Status: built by the pull request for branch claude/go-here-04-replan-row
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

2026-12-23: built. What the frame leaves open:

- **Location off** asks (frame 9a) every time, even where the ask was answered earlier this visit: a commuter who picked a start then and now wants to plan "from here" is asked to turn location on, not sent back to a start to pick.
- **The same To** is where the plan was going: the place, or one of the nearest tapped in its stead; swapped, the start they picked, or where they were. The swap is undone, as the plan is now to that end.
- **A way back to where they were** (swapped, with location on) goes to "Where you started" (the owner): in the To field, and "Walk to where you started" in the last step. The map's mark there is the E disc, which says no name. The trip it is planned from still says "your location", as that is where they are when they plan it. Not 200 m from there yet, the plan stays as it was, from the place: a ride from a point to itself helps nobody.
- **Nearly there** (suggested to the owner, to be looked at on the preview): having left where they set out from, and within 200 m of where they are going by a sure fix, there are no ways: "You’re almost there", over the walk that is left, in the same words as the trip's last step. The page remembers that they left, as nearly back looks the same as not gone yet. A correction that puts them there does the same. ⇅ plans the way back; ✕ goes to the place's card.
- **"Where the commuter is now"** is where their dot stands, as "Go here" has it, up to 50 m behind them as they move. A phone that was locked, or gave no fix for more than ten seconds, may still have them where they were before: the plan is made again, once, if the next sure fix is more than 200 m off. Not under an open trip, and never for a ride's own moves. "Go here" does the same.
