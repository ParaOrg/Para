# 08: Studio: the entry point editor

Status: built by the pull request from `claude/studio-entry-points`, 2026-12-24
Type: task
Blocked by: 06, 07 (the same panel); the owner's design (spec, section f, 4)

Read `../spec.md` and ADR 0021 first.

## What to build

Adding, moving, setting and deleting a station's entry points, as the spec's section d has it.

## Files

New `drawing/use-entry-points.ts`, `panels/entry-points-section.tsx`, a marker and stories; `history.ts`, `draft.ts`, `use-draw-events.ts`, `use-draw-keys.ts`. `use-drawing.ts` is at its length cap.

## Acceptance checks

- Every step in section d works by mouse, finger and keyboard.
- Undo runs across corners and entry points; a reload keeps them.
- Tests: `hotspot-test`, `studio-phone-test`.

## Worth knowing

The publish refuses the whole map when the published one has stations with entry points and the new one has none (`scripts/publish/shrink-guard.mjs`, from ticket 05). So an editor who tries this on one station, publishes, and then deletes its last entry point stops the next publish until another station has one, or it is run with `--force`.

Known, and left as they are:

- On a phone, "Close this and open it again" means ✕, Discard, then Edit: "Back to map" keeps the drawing, and with it the entry points it opened with.
- A draft discarded in another tab can make this tab's next save refuse when nothing would have been overwritten. Nothing is lost: opened again, it saves.
