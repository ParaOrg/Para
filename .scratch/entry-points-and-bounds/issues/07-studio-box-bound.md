# 07: Studio: the box's bound

Status: built by the pull request from `claude/studio-box-bound`, 2026-12-24
Type: task
Blocked by: 06; the owner's design (spec, section f, 5)

Read `../spec.md` and ADR 0021 first.

## What to build

The choice in the hotspot panel, the "Skipped, going the other way" list and its warnings.

## Files

New `panels/box-bound-field.tsx` and `panels/skipped-directions.tsx` with stories; `use-hintuan-links.ts`, `hotspot-checks.ts`, `hotspot-panel.tsx` (near its length cap, so split it first).

## Acceptance checks

- The preview matches what is saved, the links the place's other boxes gain or lose included (ticket 06).
- It warns when a place is lost: a direction that skips the box and stops at no other box of its place.
- Everything works by keyboard alone.
- Tests: `tests/e2e/hotspot-test.mjs`.
