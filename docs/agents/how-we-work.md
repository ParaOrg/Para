# How we work

How the owner and the Claude sessions working on Para split the work. The owner approved these rules on 2026-10-16, and moved building to Opus on 2026-10-27.

The goals: a codebase that is easy to review, work that scales, and an app whose code, architecture and system design anyone can scan without much effort.

## Who decides what

- **The owner owns the design.** A session never makes up a look. When Figma doesn't cover something, the session collects its questions and sends them to the owner in one batch, not one at a time.
- **One coordinator session** hands out the work, merges between branches, and writes the release summary.
- **Sessions merge their own finished work** into `staging` through a pull request, once its CI is green. **Only the owner merges** into `main`. `main-protection.md` holds the rules GitHub enforces on `main`; `staging-protection.md` holds the ruleset for `staging`, for the owner to turn on.

## Which model does what

| Model  | Job                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------ |
| Opus   | Planning, architecture and system design, building (the default for a builder session), hard bugs, and reviewing         |
| Sonnet | Small, fully specified jobs: a rename, a doc update, a component from a finished Figma design                             |
| Haiku  | Watching and scanning: CI, searching the code, inventories, checklists                                                    |

- A builder session runs on Opus unless its job is small and fully specified, then Sonnet. Work that touches the offline worker, CI, the database, Cloudflare or the tiles build is always Opus: it rests on assumptions that need checking, not only on a plan.
- The cheaper the model, the clearer its brief: what to change, where, and how to prove it.
- An agent runs on Opus unless its file names a model (`CLAUDE_CODE_SUBAGENT_MODEL` in `.claude/settings.json`). The CI watcher (`.claude/agents/ci-watcher.md`) runs on Haiku.
- Work is reviewed by an Opus session other than the one that built it, before the owner sees it.

## Sessions in parallel

- Hand independent work to other sessions. At most about four build at the same time: the limit is how much the owner can review, not how fast the sessions work.
- Each session owns folders, not tasks. No two sessions edit the same file at the same time.
- The folders make five areas (`areas.json`): commuter, studio, contributor, contributor APK and shared. A pull request stays in one area where it can; CI warns when one spans several.
- Work that touches files most open pull requests touch (a rename, a pass over comments, file splits) waits until those pull requests land.
- One browser suite at a time in a container.
- Local e2e batches: one dev server per worktree, on its own port, with `PARA_BASE` set. A suite prints, as it starts, the folder and commit the server serves beside its own, and warns when they differ.
- **While building, test only the part you changed** (the owner, 2026-12-26). Run formatting, lint, the type check (`npm run format:check`, `npm run lint`, `npm run typecheck`) and the unit and browser suites that cover the change. Don't run the whole `npm run check` or every suite here, unless the owner asks or it is the test of `staging` before `main` (below): GitHub runs all of it, side by side, before anything reaches `staging`, so a full run here first only repeats it.
- A simple change (copy, a token, a class, a one-line fix) is pushed without running the checks; CI still runs on its pull request.
- **To find the suites a change reaches:**
  - Unit checks: they import the code by its path, so search for the file's name, `grep -rl "features/routes/model/ride" tests/unit`. `tests/unit/README.md` has the command for one file. If a change to shared code reaches many, `npm run test:unit` runs them all in a minute or two.
  - Browser suites: `tests/e2e/README.md` says in a line what each suite covers, and the `changes` job in `.github/workflows/ci.yml` says which folders reach which suites. Searching `tests/e2e` for the `data-testid` or the words you changed finds the rest.
  - Stories: `STORYBOOK_PLAY_ONLY=<part of the story's id> npm run check:stories` plays only those.
- A red check on GitHub is read and fixed at its cause, never re-run until it passes.
- Before queueing a change that adds code to a page, build it both ways the merge queue does: for Para's own tiles and for OpenFreeMap. The size limits are checked in both, and one can fail alone.
- Review and test side by side: the reviewer starts on a commit while its suites run, and a second review covers only what changed since the first.

## How work lands

- Work lands in batches. Each batch is one combined branch with one preview link and one summary of what changed on screen, with screenshots.
- **Don't sign in to the studio or the contributor page on a branch preview address** (`<branch>-para…workers.dev`). Its code hasn't been reviewed and it talks to the live database. Test signed-in work on staging or locally. The lasting fix is `.scratch/staging-backend/spec.md`.
- The owner reviews the screens. The coordinator and an Opus review cover the code.
- The small pull requests stay underneath, one purpose each, so the history stays readable.
- Send finished work to `staging` as soon as it passes. Don't hold it for the rest of a batch: a big pull request makes every fix cost a full check again.
- `staging` is always kept up to date with finished work.
- **Where `staging` has a merge queue** (`staging-protection.md`), a pull request runs the build job and the unit job alone: formatting, lint, the build and its guards, and the unit checks. `gh pr merge <number>` puts it in the queue, which runs every browser suite and Storybook on the commit the merge would make, and lands it only if they pass. To have the suites' answer before queueing, run the ones the change reaches locally (`tests/e2e/README.md`), or CI's "Run workflow" on the branch.
- **To stop a queued pull request, remove it from the merge queue and confirm it is out.** Turning off auto-merge isn't enough: the queue still lands it.
- Before `staging` is merged into `main`, `staging` itself is tested as a whole: `npm run check` and every browser suite.
- **A change to `.github/`** (a workflow, an action, `dependabot.yml`) merges alone, because a broken workflow stops CI for everyone. Before it merges, the coordinator gets what changed in which jobs, and the job count, and gives the go-ahead. Nothing else merges after it until staging's push run on its merge commit is green with the job count checked. The checks branch protection requires ("What changed", "Build and the public map", "The editor") keep their names, and their `needs` still cover what they covered.

## Keeping the codebase easy to scan

- **Comments say why.** Who asked for a change, when, and what the code used to do go in the commit message and the pull request, not in the code (`.claude/CLAUDE.md`, Comments).
- **Files stay under about 150 lines** (`.claude/CLAUDE.md`, Components). A new source file over 150 lines fails CI (`npm run check:long-files`); those already long are listed in `scripts/checks/long-files-baseline.json`, each held to its length, and the list may only shrink. Long files are split folder by folder, biggest first.
- **An architecture page built from the code:** the apps, the features, what each exposes, which part uses which, and where the data flows. CI checks that it is current. Planned.
- **System design:** a few diagrams of how data moves (studio, database, publish, map files, public map; and the driver app once it is designed), with each big decision in `docs/adr/`. Planned.
- **A code-health page:** `npm run health` (files over the limit, comments, components without stories, the app's size against its budget), on every CI run's summary, and pasted into each release's summary.
