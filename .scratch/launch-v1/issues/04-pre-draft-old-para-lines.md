# 04: Pre-draft old Para lines into the Playground (idea)

Status: needs-triage (owner: yes or no; nothing is built before a yes)
Type: task
Who: the owner decides; then Opus

## The idea

Today an editor searches for an old Para route, picks it, and the studio draws its line to check (`src/features/studio/old-para-routes/`). For an area the editor works through whole, a small script could make those drafts in one go: for each old Para route with a line inside the area, a Playground draft with the line and its two ends placed. The editor then checks each draft, sets its terminals and hintuans, and publishes it, or deletes it.

## Why it might help

902 of the 1,737 old Para routes have a line. Searching for each one is the slow part when a whole area is drawn.

## The risks, for the owner to weigh

- **Many unchecked drafts** in the Playground at once. Each route holds one draft at a time, so a pre-draft blocks an editor's own draft of that route until it is published or deleted.
- **Repeats:** 833 old names appear more than once (both ways round, or resubmissions). The script would have to pick one per route, or leave the choice to the editor.
- **Database writes from a script.** It writes drafts only, never published rows, and it is Opus work (`docs/agents/how-we-work.md`).
- The old lines were mostly never verified (49 of 1,737), so a draft saves drawing, not checking.

## If the owner says yes

The session first writes the plan: which area, how the script reaches the database and as whom, how a pre-draft is marked so editors can tell it apart, and how to remove the drafts a run made. The owner approves it before any code.

## Comments
