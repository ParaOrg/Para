# Simpler recording for contributors

Status: ready-for-agent

The owner approved the drafts and the recommended answers on 2026-12-24. Design: Para-Po, page "Proposal: Contributor, simpler recording" (`5438:8078`), file `MGPQFPjemLbzjNqAI5Ny4D`; its first table, "What is messy today", says why. The Android app is off for launch; the web page `/contribute/` stays open and unlisted on `para.ph`, with uploads on (ADR 0019, the amendment). So the next release brings this to real contributors: a ride already open, or saved but not sent, must still open, save and upload.

## Decisions

1. One blue line for the whole recording: dots mean walking, solid means riding.
2. Para fills in the start and end names from the nearest published hotspot, within 500 m. The contributor can always change them.
3. Discard is on the save screen only, not on the recording screen.
4. The discard question is a small sheet, in place of the full-screen hand.
5. Flagging offers Hintuan, Terminal, Many get on here, Many get off here, Long wait. A choice writes its words into the note, so nothing changes in the database.
6. My recordings on the map is a switch in Account, off at first, never while recording.
7. The recorder panel is the owner's own drawing, `5469:32423` (2026-12-24), in place of the panel in frames 1b, 1c and 1d: a compact switch with icons only, Lakad in blue and Sakay in green, the state in words above it. With no location the switch is hidden. Sakay's icon is the owner's Jeep (`4188:10954`), not the seated person.
8. A note added to a recording after it is saved is **not** built: it needs a database write path.

## Steps

| Step | What | Frames | Ticket |
| --- | --- | --- | --- |
| 1 | Recording, flagging and saving | 1a to 1f, 2a to 2e, 3a to 3f | `issues/01-record-flag-save.md` |
| 2 | Account with the recordings, and my recordings on the map | 4a to 4e | after #1650 to #1653, which change the same screens |
