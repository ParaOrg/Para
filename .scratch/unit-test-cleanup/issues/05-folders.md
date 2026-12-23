# 05: Move the tests into folders

Status: ready-for-agent
Type: task
Blocked by: 01, 02, 03, the contributor merge (`../spec.md`), and every open pull request that touches `tests/unit/`

On 2026-12-22 those pull requests are #1631, #1558, #1568, #1517, #1531, #1588 and #1007. Check again with `gh pr list` and `gh pr diff <number> --name-only`. For one that is parked for long (#1007, the stripes), ask the coordinator whether to wait or to rebase it afterwards.

Read `../spec.md` first; its rules apply. This ticket only moves files. It changes no test.

## The folders

A test goes where its subject lives. File names stay as they are.

| Folder in `tests/unit/` | Subject | Files today, about |
| --- | --- | --- |
| `routes/model/`, `map/`, `geo/`, `published/`, `search/`, `cards/` | `src/features/routes/…` | 45, 54, 8, 6, 7, 3 |
| `studio/` | `src/features/studio/` | 78 |
| `contribute/` | `src/features/contribute/` | 53 |
| `locator/`, `published-map/`, `app/` | The same in `src/` | 6, 6, 5 |
| `shared/` | `src/shared/`, `src/design-system/` | 21 |
| `workers/site/`, `workers/tiles/` | `workers/…` | 12, 6 |
| `scripts/` | `scripts/` | 58 |
| `ci/` | Workflows, and the test tools themselves | Most of the 19 files that import no app code |

The counts come from a script that looked at which folder a file imports most from. Where the script and the subject disagree, the subject wins.

`studio/` and `contribute/` start flat. Give one the code's own subfolders (`studio/drawing/`, `studio/data/`) if it still holds more than about 40 files after ticket 06.

## What to do

1. Move with `git mv`, using a script and a written list of old path to new path. Put the list in the pull request.
2. Fix the relative paths: imports, `new URL('../../…', import.meta.url)`, and paths to `fixtures/`, `../e2e/`, `error-page-stand-in.mjs` and `tiles-worker-fixture.mjs`. Those shared files stay where they are; `scripts/tiles/drawn-signature.mjs` reads `tests/unit/fixtures/basemap-styles/`.
3. In `package.json`, change `test:unit` to `"tests/unit/**/*-test.mjs"`. Keep the quotes, so that Node expands the pattern and not the shell.
4. Delete the "how to run this file" comment at the top of each test (363 files have one, and each would now be wrong). The README says it once.
5. Update the paths named elsewhere: `git grep "tests/unit/[a-z0-9-]*-test.mjs" -- ':!tests/unit'` finds about 130 names. Fix the ones in `scripts/`, `.claude/`, `README.md`, `docs/adr/` and `docs/agents/`. Leave `docs/archive/` and finished `.scratch/` tickets, which are records.
6. Update `tests/unit/README.md` with the folders and the new command, and `.claude/CLAUDE.md`, "Other naming rules", where it says `tests/unit/*-test.mjs`.

`.github/workflows/ci.yml` should need no change: its `tests/unit/*` is a shell `case` pattern, which matches subfolders too. Confirm it with a case in `queue-narrows-pull-request-test.mjs` that uses a nested path. Two comments under `.github/` name old paths. Leave them for the next `.github/` change, since those merge alone.

## Done when

- [ ] CI reports the same number of tests as `staging` just before the move. A wrong pattern skips files silently, so a green run is not enough.
- [ ] No `*-test.mjs` is left directly in `tests/unit/`.
- [ ] `git diff -M --stat` shows renames, with only path lines and the run-command comments changed.
- [ ] Open sessions are told before it merges, and it merges at a quiet moment.
