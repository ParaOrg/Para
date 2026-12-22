# 06: Studio save and drafts

Status: ready-for-agent
Type: task
Blocked by: 02 applied to the live database, 03, 04

Read `../spec.md` and ADR 0021 first.

## What to build

Both fields through the hotspot's draft. The save hands the box's bound to `linksThrough` and `terminalLinks`.

## Files

In `src/features/studio/data/`: `drafts.ts`, `hotspot-save-input.ts`, `hotspot-draft-state.ts`, `hotspot-to-edit.ts`, `draft-reads.ts`, `hotspots-read.ts`; `tests/e2e/lib/fake-studio-db.mjs`.

## Acceptance checks

- Both fields survive save, reopen, publish, unpublish and Keep my draft.
- Tests: `hotspot-save-input`, `hotspot-to-edit`.
