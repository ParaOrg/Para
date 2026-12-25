# 07: May a draft be published when its recording was withdrawn since?

Status: in progress
Blocked by: none. **Decided by the owner, 2026-12-25: option 1, refuse.** ADR 0004 says it. The studio's half is built; the database's half is prepared and not applied (below).

An editor draws a line from a recording and saves it as a draft. Then its contributor withdraws their consent. The draft is not on the map yet, so it is not published.

## The rule

- **A draft is refused** when a direction in it, or its hintuan, was drawn from a recording whose contributor withdrew since. "Drawn from" is what `contribution_use` recorded since the draft was begun.
- **What is on the map already stays publishable.** A use from before the draft was begun is of the published line. A published line redrawn from the withdrawn recording in this draft is new, and is refused.
- **One direction refused stops the route's draft.** The words name the direction.
- **A direction drawn another way** in the same draft lets go of the recording: none of the points the line before was drawn through is kept, in one save. Points moved, added or taken out leave it the same line.
- **A hintuan is refused for any recording recorded with it**: the one it was begun from, and those with a hinto in its box. The records do not say which of them it was begun from.
- **When the recordings can't be read, nothing is published.** The studio says so and offers Try again.
- **Said not to be from a recording** (Not from a recording), a drawing whose recording is withdrawn is still refused in its own form: the line under it is the recording's.
- **The words** say that the contributor withdrew and what can be done. Only the draft's maker can discard it before it has gone 7 days without a change, so another editor is told that its editor can, not to do it.

## How a use is kept

One rule, whatever fails: **while a stored draft may hold a line taken from a recording, its use is recorded or will be sent again, and it is taken back only once the draft is known to be stored without that line.**

- What a save is to write, and the use it owes, are remembered before it is sent (`data/drawn-anew.ts`, `rememberSave`; `contributors/actions/use-contribution-start.ts`, `remember`). A save with no answer may have been stored.
- Each save sends its own use, and again those of every other draft the form stored that still holds the line (`contributors/actions/record-uses.ts`). One discarded since is gone, and is not sent.
- The next save works from what the draft holds, not from which save was the last (`data/route-save-again.ts`): the form has one line, so every other direction it may have written there is emptied.
- An extra use is at worst a refusal, which drawing the line again or discarding the draft clears. A missing one publishes a withdrawn line.

Every publish of a stored draft goes through one place that asks first (`runReviewCommand` in `data/review-commands.ts`, with `data/draft-recordings.ts`): both forms, the cards, another editor's draft, a hotspot's, and Delete.

## A recording nothing came of is not Used

`get_my_stats` tells a contributor how many routes and hintuans their recordings helped, so a wrong use shows.

- A form that saves again takes back what it recorded and is no longer so: Not from a recording pressed after a publish that failed, a box made smaller, a line turned round onto the other direction.
- Discard takes back what was recorded since the draft was begun, for the editor's own draft and for another's.
- Neither touches a use from before the draft, which is of a published line.

If the uses can't be taken back once the draft is discarded, the editor is told that a recording may still be listed as used. On a card of another editor's draft, which closes with the draft, that is not said. The database's half does both in one transaction.

## What the records can't tell

- **A recording that was deleted.** Its uses go with it, so its draft looks drawn by hand and is published. The withdrawal screen offers to delete the rides in the same press, so this is the common case, not a rare one.
- **A published line redrawn from the same recording it came from.** The use is there already, with its old date, so the redraw is taken for the published line and is published.
- **A draft whose record is missing**: the record failed and the editor left without pressing again, the page closed between the two steps, or the draft is older than this change. What is still to be sent is known to the open form alone, so until its next press another editor can approve that draft.
- **A withdrawal in the moment between the draft's save and its record.** Of a direction, the database refuses the record and the form says so. Of a hintuan, it leaves a withdrawn recording out with no word (`refuse_withdrawn_use`), so the form asks about the recording once more after recording it, and publishes nothing. In both the draft is stored with no record, and its Approve later asks about nothing. The same for a use still owed when the withdrawal comes. The direction's words can't be followed either: "Press Publish again" is refused by the form's own question about the recording. Discard the draft and draw it by hand.
- **A withdrawal between the last question and the publish**, milliseconds apart.
- **A new route or hintuan published with no answer, and saved again.** The form looks whether it is on the map first, and stores no second draft (`panels/use-lost-publish.ts`). It misses two narrow cases: a publish that lands after the look-up said no, and a form that no longer knows its publish went unanswered (the page reloaded: the drawing comes back and is saved as another new one). The first leaves a draft stored as new under a published id, which can only be discarded; the second, the same place or route twice.
- **A place made in the route's form** at the end of a recording's line has no record at all.
- **A line drawn another way in more than one save**, a few points at a time: each save keeps some of the points before, so it stays the recording's, and every point the form's saves had since then counts, as an Undo can bring one back. Discard the draft and draw it again. The refusal says so: all of it before one save, none of its points kept.
- **A discard whose uses could not be taken back**, then the same recording drawn on the same direction, still empty: the use is there already with its old date, from before the new draft, so it is taken for the published line's and the draft is published (`data/draft-recordings.ts`, `forgetDraftUses`).
- **A discard whose own answer was lost**: the draft is gone and its uses are not taken back, and nothing says so. A contributor may be told of a route that did not come of theirs.
- **Two tabs of one editor** on one route: what a form's last save wrote is known to that form alone (`data/route-save-again.ts`). A line drawn anew in one tab, over what the other stored since, is compared with what this tab remembers, and one drawn by hand in one tab is emptied when the other tab's form is turned round and saved.
- **An Undo that brings the recording's line back.** A stored draft is opened, every point is drawn again, and its publish fails: the use is taken back, as the draft no longer holds the line. Undo to the old line, and a publish that fails again: the draft holds the recording's line with no use, because this form was not begun from a recording and has none to send. To do: remember the uses taken back, and send them again if one of their points returns (`data/drawn-anew.ts`).

One thing the rule costs: a form has one line, so a publish that failed, then Reverse and the other way drawn in the same form, empties the first way in the draft, its signboards with it, and nothing says so. To do: say it, or keep both.

The two about a discard go with the database's half, where Discard takes the uses back in its own transaction. A draft whose record is missing is partly closed by it: each save says what its own direction was drawn from.

**Asked of the owner, not decided**: a published route whose recording is withdrawn, unpublished and then published again.

## What was written before

- ADR 0004, amendment of 2026-12-23: "editors draw nothing new from them. Routes already drawn stay."
- `supabase/migrations/20261223090000_contributor_consent.sql`: "Uses already recorded stay", and of rides that were **deleted**: "a published route, a hotspot or a draft drawn from one stays as it is".
- The withdrawal screen, not merged: "Routes already drawn from your rides stay on the map" and "From now on, your rides are not … used to draw new routes."

Nothing said whether a draft that never was on the map counts as already drawn, or as a new route.

The withdrawal screen's words fit the decision and need no change: what stays is what is **on the map**, and nothing new is drawn.

## What happened before

Tried in the browser against the stand-in database: Use this line, Publish, the draft is stored, the last step fails, the contributor withdraws. Then:

| Case | What happens |
| --- | --- |
| (a) Publish pressed again in the same form | Refused: the recording is no longer available. The draft stays stored |
| (b) The drawing closed, the draft opened from the map, Approve | **Published** |
| (c) A reload: the drawing that comes back | Refused, as (a). The stored draft, opened and approved: **published** |
| (d) Another editor opens the draft and approves it | **Published** |
| (e) An ordinary Save as draft, the withdrawal, then Approve | **Published** |

The form asked about the recording before it saved. Approve, on a stored draft, asked nothing.

## The options

What should Approve do with a draft drawn from a recording that was withdrawn since?

**1. Refuse to publish it.** The editor discards the draft and draws the line by hand.
**2. Warn, and let the editor decide.**
**3. Leave it as it is:** a draft counts as already drawn.

| | 1. Refuse | 2. Warn | 3. Leave |
| --- | --- | --- | --- |
| Work in the studio | Approve reads the draft's recordings first, wherever it is offered: the two forms, the cards, another editor's draft | The same reading, and a place for the warning, which needs a design | None |
| Words | One refusal | The warning, and what the editor confirms | ADR 0004 and the withdrawal screen say that drafts count as already drawn |
| Database change | None for the studio to refuse. One is needed to be sure: `publish_draft` refusing it itself, as a withdrawal can come between the reading and the publish | None | None |

## Done when

Each case above is refused for a route and for a hintuan, and an ordinary draft publishes as before: `tests/e2e/studio-recording-drafts-test.mjs`. The database's half is applied by the owner.
