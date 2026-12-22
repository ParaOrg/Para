# 04: The fields in the file, and readers skip

Status: built by the pull request from `claude/box-bound-fields`, 2026-12-23
Type: task
Blocked by: 03

Read `../spec.md` and ADR 0021 first.

## What to build

The two optional fields in the reader, and `skipsBox` in every reader of the spec's section b table that works from the line instead of the links.

## Files

`model/hotspot-schema.ts`, new `model/skips-box.ts`, `published/index-schema.ts`, `model/ride.ts`, `model/row-run.ts`, `model/end-boxes.ts`, `model/line-pass.ts`, `model/one-ride-passes.ts`, `map/babaan-sides.ts` (all in `src/features/routes/`); `data/hotspots-read.ts` and `panels/drawn-timeline.ts` in `src/features/studio/`.

## Acceptance checks

- A bad value drops the field, never the hotspot or the map.
- With no bounds, every line file and its key is byte for byte the same.
- The budgets hold on CI.
- Tests: `index-tolerant-read`, `pass-stretches`, `babaan-side`.
