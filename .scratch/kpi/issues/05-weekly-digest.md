# 05: The weekly digest

Status: needs-info (02 is built, so the script can start; the workflow and its first run wait on the owner making the private repository `para-numbers` with its two secrets; spec, "What the owner does")
Type: task
Who: Opus (CI: always Opus)
Blocked by: `para-numbers` and its secrets, for step 5

## What to build

One issue a week, in a private repository, with the spec's table ("Keeping and reading it"). The owner decided on 2027-01-01 that it is private. This repository is public, and so are its workflow runs, logs, summaries and files. Read `scripts/watch/error-run.mjs`, `error-query.mjs`, `error-digest.mjs`, `github.mjs` and `.github/workflows/error-reports.yml` first, and write no second copy of what they do.

1. **The query,** `scripts/watch/count-query.mjs`: the spec's queries over the week's seven days. The part of `error-query.mjs` that posts SQL and checks the answer moves to a file both use, with no change to what the error reports do.
2. **The digest,** `scripts/watch/count-digest.mjs`: pure. The week is the last whole one, from Wednesday in Manila; `digestWeek` gives Monday's, so give it the wait as an option whose default changes nothing. The fourth digest that shows the share of trips closed early also asks the owner to look again at the 2 seconds (spec, answer 4).
3. **Small numbers:** the floor, 20, in one constant. Under it, "too few to show". The app or the website held back holds back their total. A share whose bottom is 0 says "none", one whose top is under the floor "under 20", and one that leaves under 20 out "all but under 20".
4. **Each week once.** A digest already written is never changed, and the next one's "week before" column repeats what was published and is never queried again. `alert-body.mjs`'s marker holds only a key, a date and a count, so the digest's rows need a second hidden line of their own, holding only what was shown. With no issue for the week before, the column says "no digest".
5. **The workflow,** in the private repository `ParaOrg/para-numbers`, not here. Write it in this ticket's pull request text, for the owner to paste in.
   - Once a day, off the hour, and by hand. It checks out this repository's `main`, `scripts/watch` alone, and runs the script with `GITHUB_REPOSITORY` and `GITHUB_TOKEN` its own, and `issues: write` its only write.
   - A run that finds the week's digest written ends there. No dataset yet, or no secret: a notice and a green end.
   - A failed run opens or updates one `alert` issue there, built on `alerts.mjs`, and the next run that passes closes it. Both need a small entry of their own: `report-failed-run.mjs` only opens one, this repository's watch closes the others and can't see that one, and the alert's own words name the watch.
6. **The label** `usage-digest` in `github.mjs`.
7. **The script refuses to run where others could see it:** it asks GitHub whether the repository it runs in is private, and stops before reading a count if it isn't, or if it can't tell.

## Rules

- **No workflow of this repository reads a count,** its dry runs and its pull requests included. Here the script is only tested, on made-up rows.
- The issue holds totals and shares only: never a row, a version or a day.
- **No number from a digest is written in this repository,** totals and shares included: tickets, pull requests, commits and release notes are all public.
- Even in the private logs, nothing prints a row or a number under the floor.

## Tests

- `tests/unit/count-digest-test.mjs`: 19 and 20 phones; a top of 19 and of 20; a top that leaves 19 out; 19 and 20 website visits; the total held back with its part; 0 searches; routes near shown per 100 opens; sampled rows; a week with no notes; the question about the 2 seconds, in the fourth digest that shows its share and no other; a public repository, and one whose kind can't be read, stop it before any query; Tuesday and Wednesday in Manila; the week before's numbers taken from its issue.
- The error reports' tests pass unchanged.

## Acceptance checks

- Each of the spec's queries has been run on `para_counts_preview`, and its answer checked by hand against notes sent for it.
- The first run in `para-numbers` ends green with no dataset.

## Comments
