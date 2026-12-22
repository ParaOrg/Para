# 05: Alarms and the weekly digest

Status: built by the pull request from `claude/error-reports-05-alarms`; the live run waits for the owner's read token
Type: task
Who: Opus (CI: always Opus)
Blocked by: 02; the owner's step 2 (the read token) for the live run only
Launch: needed (reports nobody reads don't help). May reach `main` before 03

## What to build

The owner hears about errors the way they hear about a down site: a GitHub issue. Read `../spec.md` ("Abuse limits", "Reading it") first, then `.github/workflows/watch.yml`, `scripts/watch/alerts.mjs`, `scripts/watch/github.mjs`, `scripts/watch/failed-run.mjs` and `scripts/watch/report-failed-run.mjs`, which this reuses and extends. Write no second copy of their issue-keeping.

Anyone can send a report (the spec's "Anyone can send a report"), so every string from a report is untrusted text in a public issue. The rules for it are in step 3 and are tested.

1. **The entry and the query.** `scripts/watch/errors.mjs`, the workflow's one script: reads, decides, then writes through `github.mjs`. `scripts/watch/error-query.mjs`: posts SQL to `https://api.cloudflare.com/client/v4/accounts/<id>/analytics_engine/sql` with the token, `FORMAT JSON`, and returns rows. Three queries, each over `para_errors` where `blob1 = 'production'`:
   - the last 3 hours, by fingerprint: `SUM(_sample_interval)` as reports, with the page, kind, name and message;
   - the last 7 days, by fingerprint and 3-hour bucket, for the baseline and for "7 days with none";
   - for each fingerprint that alarms: the newest example (`ORDER BY timestamp DESC LIMIT 1`) and its spread of builds, browsers, systems and device classes (`LIMIT 5` each).
2. **The decisions,** `scripts/watch/error-alarms.mjs`: pure, no network or clock, like `alerts.mjs`. Given the rows and the time, it gives `alerts.mjs` one result per fingerprint: failing when it alarms (new: none in the 7 days before and ≥ 20 in the window; known: ≥ 5× its 3-hour average and ≥ 20), passing only after 7 days with none (so a quiet hour never closes an alarm), and no result for a fingerprint in between, which leaves its issue as it is. The window is 3 hours because GitHub runs schedules hours late (#997); results are keyed by fingerprint, so overlapping windows edit one issue. The thresholds are named constants at the top, with the owner's numbers (spec, owner question 3).
3. **What an issue may hold** (the spec's section of that name), in `error-alarms.mjs` and `error-digest.mjs`:
   - The title from the page, the kind, the name and the fingerprint only: `Error alarm: <page> <kind> <name> (<fingerprint>)`. A name that fails 02's identifier pattern (an old or forged row) is shown as `Error`.
   - The message and the stack's top 5 frames in a code block whose fence is one backtick longer than the longest backtick run in that text, and at least 3.
   - Every `@` in report text replaced by `＠` (U+FF20), in and out of the fence.
   - Nothing else from a report outside the fence but values from fixed lists and numbers (page, kind, browser family, OS family, device buckets, counts, builds matching `[0-9a-z-]{1,16}`).
4. **`alerts.mjs` extended, not copied.** Today `planAlerts` closes an open issue on a passing result, reopens a closed one that fails again within 24 hours, and otherwise opens a new one, all under the label `alert`. It has no 7-day close, no mute and no cap. Extend it with options whose defaults keep the watch's behaviour exactly:
   - `label` (default `alert`): the error alarms use `error-alarm`, so they never fill `github.mjs`'s read of the newest 100 `alert` issues and push the watch's own out. `github.mjs`'s issue listing and label-making take the label as a parameter.
   - `mutedLabel` (default none): a closed issue carrying it (`wontfix`) for a key is never reopened, and no new issue is opened for that key, ever.
   - `maxCreates` (default unlimited): at most this many `create` actions a run (3 for error alarms). The fingerprints over the cap are listed, by fingerprint only, in a comment on the third issue the run creates (a first flood may have no alarm open before it), and come up again next run.
   - The 7-day close needs no option of its own: `error-alarms.mjs` passes a result only after 7 quiet days (step 2), and `planAlerts` closes on it as it does today.
   - `AlertIssue` gains `labels`, read by `github.mjs`.
   - `tests/unit/watch-alerts-test.mjs` keeps passing unchanged (the defaults), and gains cases for each new option.
5. **The digest,** `scripts/watch/error-digest.mjs`: pure. The top 20 fingerprints for the week, against the week before, the first build each was seen in, one example each, under step 3's rules. One issue titled `Error digest, week of <date>`, labelled `error-digest`; last week's is closed with a link to the new one.
6. **The workflow,** `.github/workflows/error-reports.yml`:
   - `schedule` hourly (off the hour, like the watch: `'41 * * * *'`), `workflow_dispatch`, and `pull_request` on its own files in dry-run (prints what it would do).
   - `permissions: contents: read, issues: write`. Secrets `CLOUDFLARE_ANALYTICS_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` passed to the one step that queries. Missing token: a notice and a green end, as `deploy.yml` does.
   - Sparse checkout of `scripts/watch`, Node 22, no `npm ci`.
   - The digest runs on Monday's first run after 00:00 Manila time (UTC+8), or on `workflow_dispatch` with an input `digest: true`.
   - A failed run reports itself with `report-failed-run.mjs`, as the other scheduled workflows do: add `error-reports.yml` to `failed-run.mjs`'s hints and runbooks (the runbook "An error alarm opened", ticket 01).
7. **The watch knows it.** `scripts/watch/watch.mjs` gains one check, in the shape of the other "last run" checks: the last successful `error-reports.yml` run is under 12 hours old (not 3: the watch has seen 7-hour gaps in GitHub's schedule, #997). The 60-day rule (ready-for-100k 04, comments) applies to this workflow too.

## Rules

- A change to `.github/` merges alone (`docs/agents/how-we-work.md`): tell the coordinator the new workflow and its job, then wait for staging's push run on its merge commit.
- The workflow writes only issues. It never writes to Cloudflare.
- An alarm issue holds nothing the Worker didn't already scrub, under step 3's rules; it doesn't add the request's or the runner's details either.

## Tests

- `tests/unit/error-alarms-test.mjs`: a new error under the threshold and over it; a known one at 4× and 6× its average; a flood that stays across overlapping windows (one issue, edited); quiet for 6 and for 8 days (stays open, closes); Analytics Engine's sample interval counted; staging's and previews' rows ignored; a title from a forged name (`<img>`, a newline, `@owner`) holds only the fixed parts; a message holding runs of 3 and 5 backticks stays inside its fence; no `@` survives in a body.
- `tests/unit/watch-alerts-test.mjs`: the existing cases unchanged; then `mutedLabel` (a `wontfix` key failing again: no action), `maxCreates` (5 new keys: 3 creates and one comment naming 2), and `label` (an error alarm under `error-alarm`).
- `tests/unit/error-digest-test.mjs`: ordering, the week-against-week numbers, an empty week ("No error reports this week."), step 3's rules, and the body's length under GitHub's 65,536-character limit with 20 long examples.
- `tests/unit/watch-failed-run-test.mjs` (existing) covers the new workflow's hint and runbook.

## Acceptance checks

- The unit checks pass, and the workflow's dry run on the PR prints the issues it would open from the preview dataset (point it at `para_errors_preview` with a `workflow_dispatch` input for the check).
- After merging, a manual run on `main` with the owner's token reads `para_errors` without error, and the watch's own `alert` issues are untouched.
- The PR says what the owner sees on their phone when an alarm opens (the GitHub app's notification) and how to mute one fingerprint (close the issue with the label `wontfix`).

## Comments

**As built (2026-12-22).** What differs from the steps above, and why:

- A title shows the error's name only if it is on a list (`scripts/watch/error-names.mjs`), else `Error`: an identifier can still be a sentence, or `evil.com`. A name added to the code for `reportError` goes on that list. The name is always in the code block.
- A fingerprint is 32 hex characters (a SHA-256's start, `workers/site/src/error-fingerprint.ts`). A title shows 12; only the whole one is matched.
- The example is the 3 commonest messages, not the newest.
- The cap of 3 covers reopened alarms too. A closed alarm is reopened however long after, not only within 24 hours: one held back by the cap would otherwise come back as a second issue. A run writes at most 60 times, a second apart, and closes issues last.
- The digest is written by the first run that finds none for the last whole week, not only on Monday's first run, so a Monday GitHub skips is made up. That leaves the `digest` input nothing to do, so there is none.
- The counts, the example and the spreads come from one query, with a second for the open alarms, not one or more for each alarm. The baseline is the median of the 7 days before, not their average, which one day's flood could raise.
- Before its first report the dataset doesn't exist, and a query of it fails, so each run asks for the list of datasets first and ends green without it.
- The workflow writes only from `main`, in a job of its own; the dry run's job has read permissions alone.
- A failed run brings its one `alert` issue up to date with no comment, since an hourly workflow would send an email an hour for one cause.
- The watch's check of the last run passes when there has been no run yet, or it would alert the moment this reaches `main`.
