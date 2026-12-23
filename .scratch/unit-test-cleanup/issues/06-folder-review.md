# 06: Review each folder

Status: ready-for-agent
Type: task
Blocked by: 04, 05

Read `../spec.md` first; its rules apply. Most of the shrinking happens here, because someone finally reads every file.

## The parts

One session and one pull request per part. No session edits another part's files or the shared `fixtures/`; a new shared helper goes in its own small pull request first.

| Part | Folders | Files, about | Claimed by |
| --- | --- | --- | --- |
| A | `routes/` | 123 | |
| B | `studio/` | 78 | |
| C | `contribute/`, `locator/`, `published-map/`, `app/`, `shared/` | 91 | |
| D | `scripts/`, `workers/`, `ci/` | 95 | |

Split part A in two (`routes/map/`, and the rest) if the pull request gets too big to review.

## What to do with each test

Take the first line that fits.

| The test… | Do this |
| --- | --- |
| is for code that is gone or a decision since reversed | Delete it |
| checks a library, or that a constant equals itself | Delete it |
| checks the same rule as another test | Keep the clearer one |
| scans the whole published map for a rule small data can show | Use small data |
| fails on a slow machine: a real sleep, or "under 200 ms" | Use `mock.timers`; move a speed limit out of the unit tests or remove it |
| repeats one check with different values, copied out | One test over a table of cases |
| is sound | Leave it alone |

Then the files:

- **Join small files into their subject's file.** 88 files had 60 lines or fewer. Clear cases: `draft-lock` with `draft-guard` (whose draft it is), `card-wait` with `slowmo`, `loop-offer` with `loop-closing`, `map-attribution` with `data-source-credits`, `use-escape` with `use-back-layer`.
- **Don't join into a file that would pass about 400 lines.** The folder already groups them.
- **Split a file over about 500 lines only if it holds two subjects.** `beside`, `map-file`, `map-data`, `gl-programs` and `timeline` are the long ones.
- **Share setup that is really the same.** Many files define their own `direction` (25 files), `hotspot` (16) and `fakeMap` (6). Share one only where the copies do the same job. Tests that read on their own are worth some repetition.
- **Shorten comments to the why.** Who asked, when, and what the code used to do belong in the commit (`.claude/CLAUDE.md`, "Comments").

Known speed limits to look at: `landmark-search` (under 200 ms and under 100 ms; its own comment says a busy machine failed it once) and `store-search` (`over the real files, the read and a search stay quick`, 6.7 s).

Left over from tickets 02 and 03, for the part that owns the file:

- `map-sources-test.mjs`: `routesBefore` and `hotspotsBefore` are copies of old code. Replace them with written-out rows once #1517, which edits them, is merged or closed.
- `resting-map-test.mjs`: reads `OUTLINE` out of `saved-hotspots-layers.ts` by regex. Export it and import it once #1517 and #1531 are merged or closed.
- `direction-row-name-test.mjs`: `before` is another copy of old code.

Three mistakes in `src/features/routes/geo/` that no test catches yet, for `pass-index-test.mjs`:

- A pass distance of 5.2 m in place of 5 m (`PASS_WITHIN_M`). The nearest made-up gap above 5 m is 5.1 m, and it rarely decides the answer.
- A box's closing edge, from its last corner back to its first, left out of the crossing check.
- A box's corners not measured to the line, only the line's points to the box's edges.

Found by the review of ticket 03 (#1658):

- `tiles-asked-test.mjs` looks for `openOn` and `transformRequest` in `workshop.tsx` alone, but the studio's map props come from `studio-map-marks.ts`. An `openOn` added there passes.
- MapView's own style button is dead code: all four users pass `hasMapStyleButton={false}`. Without it, only its stories use `BasemapControl`. Removing them is a small change of its own, not part of a test clean-up.

## Done when

- [ ] Every file in the part was read. The pull request lists what was deleted, joined or rewritten, and says how many were left alone.
- [ ] Each deletion is proven as `../spec.md`, rule 3 asks.
- [ ] An Opus session other than the builder reviewed the removed tests, not only the new ones.
- [ ] The before-and-after table is filled in.
