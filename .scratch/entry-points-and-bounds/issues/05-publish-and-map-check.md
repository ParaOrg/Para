# 05: Publish and map check

Status: built by the pull request from `claude/entry-points-publish`, 2026-12-23
Type: task
Blocked by: 02 applied to the live database, 04

Read `../spec.md` and ADR 0021 first.

## What to build

The publish reads the new column and table and writes the two fields; the nightly check follows the bound rule and repeats the lasting warnings of the spec's section d.

## Files

`scripts/publish/read-database.mjs`, `assemble.mjs`, `shapes.mjs`, `write-files.mjs`; `scripts/checks/check-map-data.mjs`.

## Acceptance checks

- With no new data, every file is byte for byte the same.
- Shapes 2 to 5 never carry the fields.
- A line file's stretches and key are worked out with the links, so they are the ones the app works out for a direction that skips a box.
- A box skipped by its bound warns of nothing; a direction linked to a box bound the other way does.
- A place lost warns: a direction that skips a box, is owed a stop at another box of its place, and is not linked to it ("SM Fairview → Buendia no longer stops at Philcoa").
- Tests: `publish-assemble`, `publish-shapes`.
