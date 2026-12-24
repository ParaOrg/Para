# Simpler recording for contributors

Status: ready-for-agent

The owner approved the drafts and the recommended answers on 2026-12-24. Design: Para-Po, page "Proposal: Contributor, simpler recording" (`5438:8078`), file `MGPQFPjemLbzjNqAI5Ny4D`; its first table, "What is messy today", says why. The Android app is off for launch; the web page `/contribute/` stays open and unlisted on `para.ph`, with uploads on (ADR 0019, the amendment). So the next release brings this to real contributors: a ride already open, or saved but not sent, must still open, save and upload.

## Decisions

1. The recording on the map is drawn as Figma `5448:8667` (2e) draws it (the owner, 2026-12-24, on seeing it: "this one I love this"; it replaces their earlier answer that day to keep the green and blue line). One blue line with a white edge: round dots where it was walked, solid where it was ridden, with a small arrow in a blue square every so often on the ridden part. Round black pins with a white edge: S at the start, E at the end, a flag at each flagged stop. A flagged stop's place, where one is known, stands beside it in a white pill. The switch keeps its blue and green.
2. Para fills in the start and end names from the nearest published hotspot, within 500 m. The contributor can always change them.
3. Discard is on the save screen only, not on the recording screen.
4. The discard question is a small sheet, in place of the full-screen hand.
5. Flag a stop keeps the interface it has: the button floating over the map, the Add a stop note pill, the note card and the Stops notes page (the owner, 2026-12-24). The drafted sheet with five choices (2d, 2e) is dropped, and the panel holds nothing about flagging. Only the flag's mark on the map changes, to the round black pin in 1.
6. My recordings on the map is a switch in Account, off at first, never while recording.
7. The recorder panel is the owner's own drawing, `5469:32423` (2026-12-24), in place of the panel in frames 1b, 1c and 1d: a compact switch with icons only, Lakad in blue and Sakay in green, the state in words above it. With no location the switch stays, beside Pause (the owner, 2026-12-24; `5469:32421` draws it hidden), so a boarding with no signal can still be marked. Sakay's icon is the owner's Jeep (`4188:10954`), not the seated person.
8. A note added to a recording after it is saved is **not** built: it needs a database write path.

## Steps

| Step | What | Frames | Ticket |
| --- | --- | --- | --- |
| 1 | Recording, flagging and saving | 1a to 1f, 2a to 2e, 3a to 3f | `issues/01-record-flag-save.md` |
| 2 | Account with the recordings, and my recordings on the map | 4a to 4e | after #1650 to #1653, which change the same screens |
