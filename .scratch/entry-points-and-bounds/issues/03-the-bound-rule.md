# 03: The bound rule, pure

Status: built by the pull request from `claude/box-bound-rule`, 2026-12-23
Type: task
Blocked by: none

Read `../spec.md` and ADR 0021 first.

## What to build

ADR 0021's rule for which way a direction goes past a box, asked by both sides of the studio's save.

## Files

New `src/features/routes/geo/box-bound.ts` and `src/features/routes/model/bound-rule.ts`; `model/stops-along.ts`, `model/beside-rule.ts`, `geo/beside.ts`, `src/features/studio/data/hotspots-geometry.ts`; the build check holds the rule out of the public page.

## Acceptance checks

- With no bounds in the data, every link on the published map is unchanged.
- `tests/unit/box-bound-test.mjs`: straight, bent, 45°, EDSA due east, across the bound, both ways, a turn-back, a loop, a line drawn from the far end, a route's own end, beside the line, and a place's other box.

## Comments

- 2026-12-23: two things the plan did not have, both from trying every bound on every road hintuan of the published map. A line that turns back on itself at the box stops, since it rides both ways there. And the part of a line that passes a box is never judged again as beside it: on a bend the nearest point can read the other way, which brought six skipped links back.
