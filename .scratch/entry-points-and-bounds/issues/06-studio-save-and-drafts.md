# 06: Studio save and drafts

Status: ready-for-agent
Type: task
Blocked by: 02 applied to the live database, 03, 04

Read `../spec.md` and ADR 0021 first.

## What to build

Both fields through the hotspot's draft. The save hands the box's bound to `linksThrough` and `terminalLinks`.

**The same save rewrites the links of the place's other boxes** (`placeKey`). A direction that skips a bounded box no longer counts its place as passed, so another box of the place, beside its line, may become its stop. `hotspotLinks` works out only the box being saved, so today nobody writes that link and the direction loses the place. Work out `hotspotLinks` for every box of the place, each with the bounds as they will be saved, and write those that changed together with this box. A bound changed or taken off goes the same way, and so does a box moved to another place by its name, for both places.

**First settle how they are written together.** A hotspot's draft carries one box's `links`, and `private.apply_draft` writes that box's alone. Either the payload gains the other boxes' links, which is a change to ticket 02's migration, or the save makes a draft for each box and they publish as one. The other boxes' own bounds and drafts must not be overwritten.

## Files

In `src/features/studio/data/`: `hotspots-geometry.ts`, `drafts.ts`, `hotspot-save-input.ts`, `hotspot-draft-state.ts`, `hotspot-to-edit.ts`, `draft-reads.ts`, `hotspots-read.ts`; `tests/e2e/lib/fake-studio-db.mjs`.

## Acceptance checks

- Both fields survive save, reopen, publish, unpublish and Keep my draft.
- Saving Philcoa as Northbound links "Philcoa underpass to Memorial Circle" to SM Fairview → Buendia, S. Palay → PITX, S. Palay → GMA Kamuning, Dahlia → Pier 15 and UP Diliman → UPLB, so all five still list Philcoa.
- Likewise the other Malaria box on S. Palay → PITX and S. Palay → GMA Kamuning, and the other Fairview Center Mall box on Pier 15 → Dahlia.
- For each of the three places, the links are the same whichever box is saved first, and equal to what `hintuansAlong` gives each route. Taking the bound off gives back the links there were.
- Tests: `hotspot-save-input` (with those cases, as small made-up maps), `hotspot-to-edit`.
