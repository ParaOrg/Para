# 06: Android: the map offline

Status: needs-info (waits on 04; the owner: how much space the tiles may take)
Type: task
Who: Opus
Blocked by: 04

Rewritten 2026-12-31 for ADR 0023: the shared core and MapLibre Android's own offline store.

## What to build

- The published map kept on the phone: the last good index, and every line file and signboard once seen, through the shared core's store. The website's rules are in `docs/system-design.md`, "What is cached where".
- Metro Manila's tiles kept for offline use, with MapLibre Android's offline regions, within a size the owner agrees. Measure the size first and bring the owner the number.
- A new monthly build of the tiles changes their addresses, so say what happens to a kept region then.

## Acceptance checks

- In airplane mode, after one open online: the map, the routes, a card with its timeline and fare, and "Where am I" all work.
- With the phone's storage full, the app opens and says what it could not keep.

## Comments
