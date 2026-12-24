# Simpler recording for contributors

Status: ready-for-agent

The owner approved the drafts and the recommended answers on 2026-12-24. Design: Para-Po, page "Proposal: Contributor, simpler recording" (`5438:8078`), file `MGPQFPjemLbzjNqAI5Ny4D`; its first table, "What is messy today", says why. The contributor page and app stay off for launch (ADR 0019): this changes how they look when they are on, not whether they are on.

## Decisions

1. One blue line for the whole recording: dots mean walking, solid means riding.
2. Para fills in the start and end names from the nearest published hotspot, within 500 m. The contributor can always change them.
3. Discard is on the save screen only, not on the recording screen.
4. The discard question is a small sheet, in place of the full-screen hand.
5. Flagging offers Hintuan, Terminal, Many get on here, Many get off here, Long wait. A choice writes its words into the note, so nothing changes in the database.
6. My recordings on the map is a switch in Account, off at first, never while recording.
7. Sakay's icon on the switch is the seated person, `sakay/seated` (`5462:2715`). One file, so another of the five can take its place.
8. A note added to a recording after it is saved is **not** built: it needs a database write path.

## Steps

| Step | What | Frames | Ticket |
| --- | --- | --- | --- |
| 1 | Recording, flagging and saving | 1a to 1f, 2a to 2e, 3a to 3f | `issues/01-record-flag-save.md` |
| 2 | Account with the recordings, and my recordings on the map | 4a to 4e | after #1650 to #1653, which change the same screens |
