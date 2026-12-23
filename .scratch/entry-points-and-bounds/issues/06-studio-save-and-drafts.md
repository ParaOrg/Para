# 06: Studio save and drafts

Status: built by the pull request from `claude/entry-points-studio-save`, 2026-12-23
Type: task
Blocked by: 02 applied to the live database, 03, 04

Read `../spec.md` and ADR 0021 first.

## What to build

Both fields through the hotspot's draft. The save hands the box's bound to `linksThrough` and `terminalLinks`.

**The same save rewrites the links of the place's other boxes** (`placeKey`). A direction that skips a bounded box no longer counts its place as passed, so another box of the place, beside its line, may become its stop. `hotspotLinks` works out only the box being saved, so today nobody writes that link and the direction loses the place. Work out `hotspotLinks` for every box of the place, each with the bounds as they will be saved, and write those that changed, as below. A bound changed or taken off goes the same way, and so does a box moved to another place by its name, for both places.

**How they are written (decided 2026-12-23): a draft for each box, published one after another, the bounded box first.** Ticket 02's migration does not change: a hotspot's draft carries one box's `links`, and `private.apply_draft` writes that box's alone.

- A publish rewrites the box's whole row, so another box's draft carries all of it as it is live: name, outline, line, ticks, its own bound and entry points. Only its links differ.
- A box that already has a draft, the editor's own or another's, is left alone. The database allows one draft for each box, and `storeDraft` replaces what it finds, so writing it would lose or publish unfinished work.
- The studio tells the editor which boxes are left, because of a draft or because a publish failed, and that a route may miss the place until they are saved. Saving again writes those still owed.

**As built: the other boxes are written when the box is published**, from the form's Publish or an Approve, not when it is saved as a draft. A draft of its own can still be discarded, and drafts made with it would stay behind, each one then "already has a draft" at the publish. Where a box of the place has a bound, or had one before the publish, every hintuan of the place is looked at; where none has, the published one alone, so a box left with old links is put right by its own next publish; a box alone at its place, only where it has, or had, a bound. A publish whose answer is lost is treated as one that may have gone through. The rule is in `place-links.ts`, the writing in `place-check.ts` and `place-publish.ts`, the words in `boxes-left.ts`; the map's toast says them, with Try again (`boxes-left-toasts.tsx`).

## Files

In `src/features/studio/data/`: `hotspots-geometry.ts`, `drafts.ts`, `hotspot-save-input.ts`, `hotspot-draft-state.ts`, `hotspot-to-edit.ts`, `draft-reads.ts`, `hotspots-read.ts`; `tests/e2e/lib/fake-studio-db.mjs`.

## Acceptance checks

- Both fields survive save, reopen, publish, unpublish and Keep my draft.
- Saving Philcoa as Northbound links "Philcoa underpass to Memorial Circle" to SM Fairview → Buendia, S. Palay → PITX, S. Palay → GMA Kamuning, Dahlia → Pier 15 and UP Diliman → UPLB, so all five still list Philcoa.
- Likewise the other Malaria box on S. Palay → PITX and S. Palay → GMA Kamuning, and the other Fairview Center Mall box on Pier 15 → Dahlia.
- For each of the three places, the links are the same whichever box is saved first, and equal to what `hintuansAlong` gives each route. Taking the bound off gives back the links there were.
- With a half-finished draft on "Philcoa underpass to Memorial Circle", saving Philcoa as Northbound leaves that draft as it was and names the box as left.
- Tests: `hotspot-save-input` (with those cases, as small made-up maps), `hotspot-to-edit`.
