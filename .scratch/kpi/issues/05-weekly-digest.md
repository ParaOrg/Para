# 05: The weekly digest

Status: needs-info (the script is built, by the pull request from `claude/kpi-05-digest-script`, 2027-01-01; the workflow and its first run wait on the script reaching `main` and on the owner making the private repository `para-numbers` with its two secrets; spec, "What the owner does")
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

## The workflow, to paste

For the owner, once `scripts/watch/counts.mjs` is on `main` (until then every run fails) and `para-numbers` is private and has its two secrets: in `para-numbers`, Add file → Create new file → `.github/workflows/usage-digest.yml`, paste this, Commit. Then Actions → Usage digest → Run workflow. The first run should end green with a notice that no count has been kept yet.

```yaml
# The weekly digest of Para's usage counts, as an issue here (ParaOrg/Para, docs/adr/0024). Once a
# day it fetches the digest's script from Para's main, and the first run from Wednesday, Manila
# time, writes the issue for the week that ended on Sunday. The script refuses to run if this
# repository isn't private.
#
# It reads two repository secrets: CLOUDFLARE_ANALYTICS_TOKEN, a token that can only read analytics,
# and CLOUDFLARE_ACCOUNT_ID. Without them a run ends green with a notice.
name: Usage digest

on:
  schedule:
    - cron: '23 1 * * *' # 09:23 in Manila
  workflow_dispatch:

permissions: {}

concurrency:
  group: usage-digest
  cancel-in-progress: false

jobs:
  digest:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      issues: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
        with:
          repository: ParaOrg/Para
          ref: main
          persist-credentials: false
          sparse-checkout: scripts/watch
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7
        with:
          node-version: 22
      - name: Write the week's digest, if it has none
        env:
          GITHUB_TOKEN: ${{ github.token }}
          CLOUDFLARE_ANALYTICS_TOKEN: ${{ secrets.CLOUDFLARE_ANALYTICS_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: node scripts/watch/counts.mjs

  # Opens or updates one `alert` issue when the run failed, and closes it when the next one passes.
  alert:
    needs: digest
    if: ${{ !cancelled() }}
    runs-on: ubuntu-latest
    timeout-minutes: 5
    permissions:
      issues: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7
        with:
          repository: ParaOrg/Para
          ref: main
          persist-credentials: false
          sparse-checkout: scripts/watch
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7
        with:
          node-version: 22
      - name: Keep the alert issue
        env:
          GITHUB_TOKEN: ${{ github.token }}
          RESULT: ${{ needs.digest.result }}
          RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
        run: node scripts/watch/report-digest-run.mjs
```

## Comments

**As built (2027-01-01).** What differs from the steps above, or fills them in, and why:

- The query helper, the week's wait and the closing of older digests came first, in a pull request of their own.
- The owner's answers of 2027-01-01, after the first build: a share that adds the app and the website together (closed early, empty routes near, the map's load) shows the one that has enough alone, marked "website only" or "app only", when the other is held back. Under 20 trips say "under 20", however many phones there were; the total then says "too few to show", and so does trips per phone when they are the app's, or the two would give them away. Shares go on counting cases, not phones, and the line under the table says so.
- The share closed early never says "none", which would say that the trips are 0: with none of either it says "under 20".
- Accepted (the owner, 2027-01-01): in a rare week the exact counts shown can still give a small one away by arithmetic. About 20 trips closed early beside about 19 looked up fix each other, and with about 40 to 60 active phones and 20 to 40 first days, so can the phones that came back. Holding those lines back would blank them in most early weeks.
- Only a share with the app in it counts towards the fourth digest: one marked "website only" doesn't (the owner, 2027-01-01).
- The row is "Phone-days refused (429)", since it counts phone-days (the owner, 2027-01-01).
- An app with no notes at all says "too few to show" like one with 19: "none" would be a number under the floor.
- "Under 20" and "all but under 20" count cases in every line, the one per 100 opens included. A line under the table says so.
- First-use success and the map's load each show two shares side by side, and what is left between them is a group too: phones that reached a route card but no trip, and maps drawn in 4 to 8 seconds. When that group is under 20, the second share says "too few to show", unless it is in words already.
- A share under 2% or over 98% has one decimal, so that it never reads 0% or 100%.
- The count towards the fourth digest is of earlier digests whose hidden line holds the share as a percentage. One that says "too few to show", "none", "under 20" or "all but under 20" doesn't count, and nor does one marked "website only".
- A run that finds the week's digest written reads no count. It still closes an older one left open by a run that failed half-way.
- A repository is private only if GitHub says `private`, not `internal`. In any other the run fails.
- The workflow has two jobs a day, and GitHub counts each as a whole minute: about 60 a month, not the 30 first planned.
- The queries were run on made-up answers only. Both acceptance checks are open: the first needs notes in `para_counts_preview` and a token that reads it, the second `para-numbers`.
