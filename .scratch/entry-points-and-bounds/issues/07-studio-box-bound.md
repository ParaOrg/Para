# 07: Studio: the box's bound

Status: needs-info
Type: task
Blocked by: 06; the owner's design (spec, section f, 5)

Read `../spec.md` and ADR 0021 first.

## What to build

The choice in the hotspot panel, the "Skipped, going the other way" list and its warnings.

## Files

New `panels/box-bound-field.tsx` and `panels/skipped-directions.tsx` with stories; `use-hintuan-links.ts`, `hotspot-checks.ts`, `hotspot-panel.tsx` (near its length cap, so split it first).

## Acceptance checks

- The preview matches what is saved.
- Everything works by keyboard alone.
- Tests: `tests/e2e/hotspot-test.mjs`.
