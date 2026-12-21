# 05: Alarms and the weekly digest

Status: ready-for-agent
Type: task
Who: Opus (CI: always Opus)
Blocked by: 02; the owner's step 2 (the read token) for the live run only
Launch: needed (reports nobody reads don't help). May reach `main` before 03

## What to build

The owner hears about errors the way they hear about a down site: a GitHub issue. Read `../spec.md` ("Reading it") first, then `.github/workflows/watch.yml`, `scripts/watch/alerts.mjs`, `scripts/watch/github.mjs`, `scripts/watch/failed-run.mjs` and `scripts/watch/report-failed-run.mjs`, which this reuses. Write no second copy of their issue-keeping.

1. **The query,** `scripts/watch/error-query.mjs`: posts SQL to `https://api.cloudflare.com/client/v4/accounts/<id>/analytics_engine/sql` with the token, `FORMAT JSON`, and returns rows. Three queries, each over `para_errors` where `blob1 = 'production'`:
   - the last 3 hours, by fingerprint: `SUM(_sample_interval)` as reports, with the page, kind, name and message;
   - the last 7 days, by fingerprint and 3-hour bucket, for the baseline;
   - for each fingerprint that alarms: the newest example (`ORDER BY timestamp DESC LIMIT 1`) and its spread of builds, browsers, systems and device classes (`LIMIT 5` each).
2. **The decisions,** `scripts/watch/error-alarms.mjs`: pure, no network or clock, like `alerts.mjs`. Given the rows and the time, which fingerprints alarm (new: none in the 7 days before and ≥ 20 in the window; known: ≥ 5× its 3-hour average and ≥ 20), which close (7 days with none), and each issue's title and body. The window is 3 hours because GitHub runs schedules hours late (#997); an alarm is keyed by fingerprint, so overlapping windows edit one issue. The thresholds are named constants at the top, with the owner's numbers (spec, owner question 3). The body never holds a blob that hasn't a fixed meaning: the message and the stack's top 5 frames, in a code block, and the counts.
3. **The digest,** `scripts/watch/error-digest.mjs`: pure. The top 20 fingerprints for the week, against the week before, the first build each was seen in, one example each. One issue titled `Error digest, week of <date>`, labelled `error-report`; last week's is closed with a link to the new one.
4. **The workflow,** `.github/workflows/error-reports.yml`:
   - `schedule` hourly (off the hour, like the watch: `'41 * * * *'`), `workflow_dispatch`, and `pull_request` on its own files in dry-run (prints what it would do).
   - `permissions: contents: read, issues: write`. Secrets `CLOUDFLARE_ANALYTICS_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` passed to the one step that queries. Missing token: a notice and a green end, as `deploy.yml` does.
   - Sparse checkout of `scripts/watch`, Node 22, no `npm ci`.
   - The digest runs on Monday's first run after 00:00 Manila time (UTC+8), or on `workflow_dispatch` with an input `digest: true`.
   - A failed run reports itself with `report-failed-run.mjs`, as the other scheduled workflows do: add `error-reports.yml` to `failed-run.mjs`'s hints and runbooks (the runbook "An error alarm opened", ticket 01), so the watch-failed-run unit check covers it.
5. **The watch knows it.** `scripts/watch/watch.mjs` gains one check, in the shape of the other "last run" checks: the last successful `error-reports.yml` run is under 12 hours old (not 3: the watch has seen 7-hour gaps in GitHub's schedule, #997). The 60-day rule (ready-for-100k 04, comments) applies to this workflow too.

## Rules

- A change to `.github/` merges alone (`docs/agents/how-we-work.md`): tell the coordinator the new workflow and its job, then wait for staging's push run on its merge commit.
- The workflow writes only issues. It never writes to Cloudflare.
- An alarm issue holds nothing the Worker didn't already scrub; it doesn't add the request's or the runner's details either.

## Tests

- `tests/unit/error-alarms-test.mjs`: a new error under the threshold and over it; a known one at 4× and 6× its average; a flood that stays across overlapping windows (one issue, edited); quiet for 6 and for 8 days (stays open, closes); Analytics Engine's sample interval counted; staging's and previews' rows ignored; a fingerprint closed as `wontfix` never reopened.
- `tests/unit/error-digest-test.mjs`: ordering, the week-against-week numbers, an empty week ("No error reports this week."), and the body's length under GitHub's 65,536-character limit with 20 long examples.
- `tests/unit/watch-failed-run-test.mjs` (existing) covers the new workflow's hint and runbook.

## Acceptance checks

- The unit checks pass, and the workflow's dry run on the PR prints the issues it would open from the preview dataset (point it at `para_errors_preview` with a `workflow_dispatch` input for the check).
- After merging, a manual run on `main` with the owner's token reads `para_errors` without error.
- The PR says what the owner sees on their phone when an alarm opens (the GitHub app's notification) and how to mute one fingerprint (close the issue with the label `wontfix`: the alarm then never reopens it).

## Comments
