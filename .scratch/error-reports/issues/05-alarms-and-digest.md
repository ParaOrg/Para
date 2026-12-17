# 05: Alarms and the weekly digest

Status: ready-for-agent
Type: task
Who: Opus (CI: always Opus)
Blocked by: 02; the owner's step 3 (the read token) for the live run

## What to build

The owner hears about errors the way they hear about a down site: a GitHub issue. Read `../spec.md` ("Reading it") first, then `.github/workflows/watch.yml`, `scripts/watch/alerts.mjs` and `scripts/watch/github.mjs`, which this reuses.

1. **The query,** `scripts/watch/error-query.mjs`: posts SQL to `https://api.cloudflare.com/client/v4/accounts/<id>/analytics_engine/sql` with the token, `FORMAT JSON`, and returns rows. Three queries, each over `para_errors` where `blob1 = 'production'`:
   - the last hour, by fingerprint: `SUM(_sample_interval * double3)` as reports, with the page, kind, name and message;
   - the last 7 days, by fingerprint and hour, for the baseline;
   - for each fingerprint that alarms: the newest example (`ORDER BY timestamp DESC LIMIT 1`) and its spread of builds, browsers, systems and device classes (`LIMIT 5` each).
2. **The decisions,** `scripts/watch/error-alarms.mjs`: pure, no network or clock, like `alerts.mjs`. Given the rows and the time, which fingerprints alarm (new: none in 7 days and ≥ 20 in the hour; known: ≥ 5× the hourly average and ≥ 20), which close (7 days with none), and each issue's title and body. The thresholds are constants at the top, named, with the owner's numbers (spec, owner decision 2). The body never holds a blob that hasn't a fixed meaning: the message and the stack's top 5 frames, in a code block, and the counts.
3. **The digest,** `scripts/watch/error-digest.mjs`: pure. The top 20 fingerprints for the week, against the week before, the first build each was seen in, one example each. One issue titled `Error digest, week of <date>`, labelled `error-report`; last week's is closed with a link to the new one.
4. **The workflow,** `.github/workflows/error-reports.yml`:
   - `schedule` hourly (off the hour, like the watch: `'41 * * * *'`), `workflow_dispatch`, and `pull_request` on its own files in dry-run (prints what it would do).
   - `permissions: contents: read, issues: write`. Secrets `CLOUDFLARE_ANALYTICS_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` passed to the one step that queries. Missing token: a notice and a green end, as `deploy.yml` does.
   - Sparse checkout of `scripts/watch`, Node 22, no `npm ci`.
   - The digest runs on Monday's first run after 00:00 Manila time (UTC+8), or on `workflow_dispatch` with an input `digest: true`.
5. **The watch knows it.** `scripts/watch/watch.mjs` gains one check: the last successful `error-reports.yml` run is under 3 hours old (with the other "last run" checks, same shape). The 60-day rule (ready-for-100k 04, comments) applies to this workflow too; it is kept alive with the others if the owner takes that fix.

## Rules

- A change to `.github/` merges alone (`docs/agents/how-we-work.md`): tell the coordinator the new workflow and its job, then wait for staging's push run on its merge commit.
- The workflow writes only issues. It never writes to Cloudflare.
- An alarm issue holds nothing the Worker didn't already scrub; it doesn't add the request's or the runner's details either.

## Tests

- `tests/unit/error-alarms-test.mjs`: a new error under the threshold and over it; a known one at 4× and 6× its average; a flood that stays (one issue, edited); quiet for 6 and for 8 days (stays open, closes); a sampled page's weight counted; staging's rows ignored.
- `tests/unit/error-digest-test.mjs`: ordering, the week-against-week numbers, an empty week ("No error reports this week."), and the body's length under GitHub's 65,536-character limit with 20 long examples.

## Acceptance checks

- `npm run test:unit` passes, and the workflow's dry run on the PR prints the issues it would open from the preview dataset (point it at `para_errors_preview` with a `workflow_dispatch` input for the check).
- After merging, a manual run on `main` with the owner's token reads `para_errors` without error.
- The PR says what the owner sees on their phone when an alarm opens (the GitHub app's notification) and how to mute one fingerprint (close the issue with the label `wontfix`: the alarm then never reopens it; build that).

## Comments
