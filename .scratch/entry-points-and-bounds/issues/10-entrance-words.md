# 10: Entrance words on the cards

Status: built by the pull request from `claude/entrance-words`, 2026-12-23, bar the Go here trip card
Type: task
Blocked by: 04; commuter search 08 (the place card); Go here 11 (the trip card); the owner's design (spec, section f, 3)

Read `../spec.md` and ADR 0021 first.

## What to build

The entrances as text on the trip card and the place card, for the stations picked.

As built, from the approved frame (Figma 5419:3280):

- **Place card:** every entrance of the place's own stations, under "Go here".
- **Trip card:** over the stops, the entrances at the stations where the ride starts and ends, for the trip's way and Both. Picking is off on the public map, so these are the trip's own Start and End; opened from Routes near you, the station boarded at takes the Start's place. The rest of the line's stations, whose signs the map shows too, are there for a screen reader alone.
- **Hotspot's card (HintuanCard):** the place card's list, under the title and over the rows. The place was chosen while building, after the place card's; commuters can't open this card while `VITE_HOTSPOT_TAPS` is off.
- **Go here's trip card** is still to do: it is a card of its own, and another change was at its rows.

## Files

New `model/entry-point-words.ts`, `cards/station-entrances.tsx`; the trip card and the place card.

## Acceptance checks

- The words match the icons shown for each trip.
- Tests: unit on the words; stories; `phone-test`.
