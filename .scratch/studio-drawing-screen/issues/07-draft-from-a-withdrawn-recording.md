# 07: May a draft be published when its recording was withdrawn since?

Status: needs-info
Blocked by: none. The owner decides, and the answer has to match the words of the withdrawal screen (branch `claude/withdraw-consent`), which wait for the owner's and the lawyer's OK.

An editor draws a line from a recording and saves it as a draft. Then its contributor withdraws their consent. The draft is not on the map yet. Today any editor can still publish it.

## What is written today

- ADR 0004, amendment of 2026-12-23: "editors draw nothing new from them. Routes already drawn stay."
- `supabase/migrations/20261223090000_contributor_consent.sql`: "Uses already recorded stay", and of rides that were **deleted**: "a published route, a hotspot or a draft drawn from one stays as it is".
- The withdrawal screen, not merged: "Routes already drawn from your rides stay on the map" and "From now on, your rides are not … used to draw new routes."

Nothing says whether a draft that never was on the map counts as already drawn, or as a new route.

## What happens today

Tried in the browser against the stand-in database: Use this line, Publish, the draft is stored, the last step fails, the contributor withdraws. Then:

| Case | What happens |
| --- | --- |
| (a) Publish pressed again in the same form | Refused: the recording is no longer available. The draft stays stored |
| (b) The drawing closed, the draft opened from the map, Approve | **Published** |
| (c) A reload: the drawing that comes back | Refused, as (a). The stored draft, opened and approved: **published** |
| (d) Another editor opens the draft and approves it | **Published** |
| (e) An ordinary Save as draft, the withdrawal, then Approve | **Published** |

The form asks about the recording before it saves. Approve, on a stored draft, asks nothing.

## The decision

What should Approve do with a draft drawn from a recording that was withdrawn since?

**1. Refuse to publish it.** The editor discards the draft and draws the line by hand.
**2. Warn, and let the editor decide.**
**3. Leave it as it is:** a draft counts as already drawn.

| | 1. Refuse | 2. Warn | 3. Leave |
| --- | --- | --- | --- |
| Work in the studio | Approve reads the draft's recordings first, wherever it is offered: the two forms, the cards, another editor's draft | The same reading, and a place for the warning, which needs a design | None |
| Words | One refusal | The warning, and what the editor confirms | ADR 0004 and the withdrawal screen say that drafts count as already drawn |
| Database change | None for the studio to refuse. One is needed to be sure: `publish_draft` refusing it itself, as a withdrawal can come between the reading and the publish | None | None |

The builder's view: 1. It is the one that keeps "not used to draw new routes" true for someone who withdrew before anything was on the map.

## Can an editor tell which recordings a draft was drawn from?

The stored draft itself says nothing about recordings. `contribution_use` does: it holds the recording and the id of the direction or the hintuan, which the draft holds too. Editors may read it, and whether the recording was withdrawn, so 1 and 2 can be built on it without a database change. It does not cover everything:

- **A draft whose record is missing.** Until this ticket's change (below), a publish that failed after its draft was stored recorded nothing. Drafts left that way look drawn by hand.
- **A recording that was deleted.** Its uses go with it, so the draft looks drawn by hand too. The withdrawal screen offers to delete the rides in the same press. Telling these apart needs a database change that keeps a trace.
- **A line already on the map** and edited since has the same record. It was already drawn, so 1 and 2 must look only at directions and hintuans not yet published.
- **A hintuan** is recorded for every recording with a hinto inside its box, not only the one it was begun from. If one of five was withdrawn, does that stop it?
- **A route's draft holds both directions.** If only one came from the recording, 1 stops the other too, until that one is taken out.

## Changed already

The recording is now recorded as used once the draft is stored and before it is published. So a draft whose publish failed has its record, and a recording is never Used with no draft. If the record fails or is never answered, the publish stops, the form says so, and pressing again does both.

One gap is left. If the record fails and the editor leaves without pressing again, or the page closes between the two steps, the draft stays with no record. Closing it needs a database change: `claim_draft` and `save_draft` taking the recordings with the draft, in one transaction. It is worth doing with 1 or 2, and not needed for 3.

## Done when

The owner has chosen, and ADR 0004 says it. For 1 or 2: each case above follows it, in `studio-contributors-test.mjs`, with a check that fails without the change.
