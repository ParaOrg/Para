# Unit test cleanup

Status: the owner said go for 01 on 2026-12-22, and for 02, 03 and 04 on 2026-12-23. 05 waits for the contributor merge, 06 for launch

The owner, 2026-12-22: `tests/unit/` has too many files, some outdated, some testing too much. Make it clean and compact.

Read this file first, then take one ticket from `issues/`.

## Where it stands

Measured on `staging` at `0b842884a`, with times from CI run 51003990355.

| | |
| --- | --- |
| Test files, all in one folder | 387 (60 on 2026-10-15, 290 on 2026-12-01) |
| Tests | 3,226, all passing |
| Lines | 59,623, beside about 112,000 lines in `src/` without stories |
| The unit step in CI | 126 to 189 s over nine runs; 126 s in the run measured here |
| `map-data-test.mjs` alone | 92 s of test time, 44% of the whole suite's |
| Files of 60 lines or fewer | 88 |
| Files over 300 lines | 31, holding 15,816 lines |

About 30 of the 387 files were read for this plan, some only in part; the rest were measured by script. Most of what was read is sound: it checks real rules with clear names. So this is a tidy, not a mass deletion. Five things make the folder hard to live with:

1. **No folders.** 387 files in one list.
2. **Tests of code that is gone.** Some keep a word-for-word copy of a function replaced in October and compare today's code with it. `babaan-side-test.mjs` has already been loosened, because today's code is right where the old copy is wrong.
3. **Tests of how the source is typed.** They read a `.tsx` file as text and match a regex on it. A harmless rename fails them, and a real bug can pass.
4. **Work done twice.** The whole published map is checked again and again in unit tests, though the publish workflow checks it on every publish.
5. **One small file per change.** Many pull requests added a new file instead of a case in the file that was there.

## What done looks like

- `tests/unit/` mirrors the code's folders, and its top level holds folders, not tests.
- One test file per subject. A new case goes into the file that is there.
- No copy of replaced code, and no regex on app source outside the short list in ticket 03.
- The unit step takes under 60 s in CI. This is a target, not a measurement. Ticket 01 brought it to 101 and 107 s, on runners where it took 179 to 189 s before.
- Every rule tested today is still tested, or its removal is named in a pull request.

No target is set for the number of tests or lines: a target would push sessions to delete good tests. Each ticket reports its own before and after.

## Tickets

| # | Ticket | Files it owns | Blocked by |
| --- | --- | --- | --- |
| 01 | [Make the slow tests fast](issues/01-slow-tests.md) | `map-data`, `snap-preview-reuse`, `basemap-cache` | Nothing |
| 02 | [Drop the copies of old code](issues/02-old-code-copies.md) | `babaan-side`, `chevrons`, `framing`, `basemap-host`, `pass-stretches`, `pass-index`, `line-index`, `landmark-search` | #1633 and #1641 with its follow-up, for two of the files |
| 03 | [Stop testing source text](issues/03-source-text.md) | The files it lists | 02 |
| 04 | [Write the rules down](issues/04-rules.md) | `tests/unit/README.md`, `.claude/CLAUDE.md`, `.claude/agents/ds-reviewer.md` | Nothing |
| 05 | [Move the tests into folders](issues/05-folders.md) | All of `tests/unit/` | 01, 02, 03, and open pull requests that touch `tests/unit/` |
| 06 | [Review each folder](issues/06-folder-review.md) | One folder per session | 04, 05 |
| 07 | [A line exactly through a box's corner is cut one way only](issues/07-right-of-line-corner.md) | `right-of-line.ts`, a row in `babaan-side` | Nothing |

05 runs alone. 06 splits between up to four sessions.

**Timing:** 01 to 04 now, 05 once Record and Account are inside the commuter app, 06 after launch v1 (`../launch-v1/spec.md`).

**The contributor merge comes first.** The owner decided on 2026-12-22 to make Record and Account part of the commuter app before launch. That moves contributor code, so 05 and part C of 06 wait until it lands, and the folders in 05 follow the code as it is then.

## Rules for every ticket

1. **Work from the newest `staging`** in your own worktree. The owner's local `main` is weeks behind and has only 270 of these files.
2. **Tests only.** Don't change `src/`, `scripts/` or `workers/` unless the ticket says so. If a test shows a bug, report it; don't fix it here.
3. **Prove each deletion.** Before removing a test, name the rule it protects and the test that still protects it. Then break that rule in the source by hand, see the remaining test fail, and put the source back. If nothing fails, the test stays or its replacement is written first.
4. **Compare coverage** of the modules you touched, before and after. A drop needs a reason in the pull request.

   ```
   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test --experimental-test-coverage --test-coverage-include="src/features/routes/geo/*.ts" tests/unit/geo-test.mjs
   ```

   Coverage says a line ran, not that a test would notice it break. It supports rule 3 and does not replace it.
5. **Never weaken an assertion to make a file shorter.**
6. **Keep the tests of code nothing uses yet:** `get-off-countdown`, `one-ride-options`, `walk-words` (Go here, `../go-here/`) and `sakay-hint` (`.claude/skills/tidy/keep.md`).
7. **One pull request per ticket** (per folder in 06), into `staging`. Its description carries this table and the list of removed tests, each with the test that now covers its rule.

   | | Before | After |
   | --- | --- | --- |
   | Files | | |
   | Tests | | |
   | Lines | | |
   | Unit step in CI (s) | | |

Set a ticket's `Status:` to `claimed` before starting and `resolved` when it merges.
