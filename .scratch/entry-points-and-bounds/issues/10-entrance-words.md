# 10: Entrance words on the cards

Status: needs-info
Type: task
Blocked by: 04; commuter search 08 (the place card); Go here 11 (the trip card); the owner's design (spec, section f, 3)

Read `../spec.md` and ADR 0021 first.

## What to build

The entrances as text on the trip card and the place card, for the stations picked.

## Files

New `model/entry-point-words.ts`, `cards/station-entrances.tsx`; the trip card and the place card.

## Acceptance checks

- The words match the icons shown for each trip.
- Tests: unit on the words; stories; `phone-test`.
