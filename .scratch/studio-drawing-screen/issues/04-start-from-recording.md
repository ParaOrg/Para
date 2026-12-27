# 04: A route started from a recording

Status: resolved (2026-12-26, `../../studio-redesign/issues/07-contributors.md`)
Blocked by: 01, 03

File `MGPQFPjemLbzjNqAI5Ny4D`, page `5438:8077`. Frame: 6e `5459:9207`. Decision 8 of `../spec.md`.

## What changes

- The ride comes along as the Transportation mode when Para has a mode for it, marked "From the recording". The editor can change it. A ride with no match, or none said, fills nothing in.
- The flagged stops and hintos stand beside the line **to look at only**. They are never saved, never published, and never snapped to.
- A card says what came along (the line, the two names, the ride, the marks) and what was left behind (the walk, the fare, the times and the note).

## What stays

The save still records which recording a route came from, which is what makes it Used. The drawing kept through a reload keeps its recording. A recording withdrawn in the meantime can't start or be recorded as a use.

## Done when

`npm run check` passes, with a unit check that a saved route carries none of the marks, and one for each ride's mode. After a save, the recording moves from Waiting to Used without a reload.
