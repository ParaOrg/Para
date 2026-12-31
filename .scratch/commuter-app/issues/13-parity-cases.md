# 13: The parity cases, exported from this repository

Status: ready-for-agent
Type: task
Who: Opus
Blocked by: –

## What to build

- A Node script under `scripts/` that asks this repository's own functions in `routes/model/`, `geo/` and `published/` the questions the apps' first version asks, and writes each input with its answer as JSON. No answer is written by hand.
- It covers fares, directions, timelines, rides, the hintuan card's routes, the routes near a point, and the published map's reader.
- The files are committed, for `para-mobile` to copy into `parity-fixtures/`.
- A unit check that fails when the committed files are not what the code answers today, and a page on how to make them again.

## Acceptance checks

- Changing a rule without exporting again fails the unit check.
- A nightly publish never changes a case.

## Comments
