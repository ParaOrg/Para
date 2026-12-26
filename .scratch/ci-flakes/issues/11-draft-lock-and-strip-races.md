# Two editor suites acted before the page had drawn a lock

Status: resolved
Type: task
Priority: medium

## save-drafts-test

It failed 1 run in 3 or more on a busy machine, on `staging`'s code as on the studio redesign's, in
two places:

- `the outbound's detail offers "+ Add route"` read the button once, 0.7 s after the tap. The card
  offers it only when it has read whether another editor holds the route's draft.
- "Another editor's draft still refuses the delete" put the other editor's draft in place while the
  card was still reading. Read late, that draft locks the card, so there was no ⋮ to press, and the
  suite waited 30 s for it.

With those reads held for 1.2 s the old suite fails in both places and the new one passes. It now
waits for the button, and puts the other draft in place once no such read is on its way.

## studio-recording-strip-test

`while it asks, neither end moves` failed once, in the push run on `staging` after #1689 (run
51923385507): the start had moved 0.1 km, the first of the drag's ten steps. The lock is drawn from
a mutation's `isPending`, which reaches the page just after the request leaves, and the suite began
dragging as soon as the request had. It now waits for the fields to be locked. The cause is read
from the code: slowing the page 12 times did not bring the failure back.
