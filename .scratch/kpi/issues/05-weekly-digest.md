# 05: The weekly digest

Status: needs-info (the owner approves the plan, `../spec.md`, and answers question 3)
Type: task
Who: Opus (CI: always Opus)
Blocked by: 02; the read token (error reports' step 2) for the live run only

## What to build

One GitHub issue a week with the spec's table ("Keeping and reading it"). Read `scripts/watch/error-run.mjs`, `error-query.mjs`, `error-digest.mjs`, `github.mjs` and `.github/workflows/error-reports.yml` first, and write no second copy of what they do.

1. **The query,** `scripts/watch/count-query.mjs`: the spec's queries over the week's seven days. The part of `error-query.mjs` that posts SQL and checks the answer moves to a file both use, with no change to what the error reports do.
2. **The digest,** `scripts/watch/count-digest.mjs`: pure. The week is the last whole one, from Wednesday in Manila; `digestWeek` gives Monday's, so give it the wait as an option whose default changes nothing.
3. **Small numbers:** the floor, 20, in one constant. Under it, "too few to show". The app or the website held back holds back their total. A share whose bottom is 0 says "none", one whose top is under the floor "under 20", and one that leaves under 20 out "all but under 20".
4. **Each week once.** A digest already written is never changed, and the next one's "week before" column repeats what was published and is never queried again. `alert-body.mjs`'s marker holds only a key, a date and a count, so the digest's rows need a second hidden line of their own, holding only what was shown. With no issue for the week before, the column says "no digest".
5. **The workflow,** `.github/workflows/usage-counts.yml`: once a day, off the hour; a run that finds the week's digest written ends there. It writes from `main` alone, and is a dry run anywhere else. The same secrets; without them, a notice and a green end. Before the first note there is no dataset: a green end too. A failed run reports itself with `report-failed-run.mjs`.
6. **The label** `usage-digest` in `github.mjs`.

If the owner prefers a private place (question 3), the script stays and the issue goes to a private repository with a token of its own. Agree that before building.

## Rules

- A change to `.github/` merges alone (`docs/agents/how-we-work.md`).
- The issue holds totals and shares only: never a row, a version or a day.
- A dry run prints the same held-back digest. Actions logs are public too, so nothing prints a number under the floor.

## Tests

- `tests/unit/count-digest-test.mjs`: 19 and 20 phones; a top of 19 and of 20; a top that leaves 19 out; 19 and 20 website visits; the total held back with its part; 0 searches; routes near shown per 100 opens; sampled rows; a week with no notes; Tuesday and Wednesday in Manila; the week before's numbers taken from its issue.
- The error reports' tests pass unchanged.

## Acceptance checks

- Each of the spec's queries has been run on `para_counts_preview`, and its answer checked by hand against notes sent for it.
- The first run on `main` ends green with no dataset.

## Comments
