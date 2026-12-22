# 01: The decision's records

Status: built by the pull request from `claude/error-reports-01-records`, 2026-12-22
Type: task
Who: Sonnet
Blocked by: none
Launch: needed (error reports are live before launch, the owner, 2026-12-22)

## What to write

Docs only. The records the code in 02 to 05 and 07 will point at. Read `../spec.md` first; every sentence here must match it.

1. **The ADR,** `docs/adr/0020-pages-send-anonymous-error-reports.md`, `status: accepted`, dated the day it is written, in the shape of the others. The number is **0020**: on 2026-12-22, 0016 is the signboards' (on `staging`), 0017 is claimed by the paused route-votes PR #1558, 0018 by the walking router's draft and 0019 by #1617. If another lands first, take the next free one and say so in the PR.
   - The decision: the public map and the studio send a short anonymous error report to `/api/errors` on the site's own Worker, which keeps it in Workers Analytics Engine for three months. Option B of ready-for-100k 08, the owner's choice of 2026-12-16, over Sentry; made a launch need on 2026-12-22.
   - What a report carries and never carries: the spec's "The promise", as a short list.
   - Consequences: the public map now sends one thing, and only this; reports are Worker requests on the Workers Paid plan, a few per cent of its included requests at worst (the spec's "Cost"); the emergency stop is a WAF rule on the `para.ph` zone; the owner reads them as public GitHub issues, kept for good, made hourly by `error-reports.yml` with the watch's issue code; anyone can send a report, so what an issue may hold is limited (the spec's "What an issue may hold").
2. **Amend ADR 0001 and ADR 0004** with a dated line each (`## Amendment, <date>`) pointing to the new ADR: the public map still never sends a coordinate, an identity or a request to the database; it now sends an anonymous error report when something fails. Don't rewrite their bodies.
3. **The glossary,** `CONTEXT.md`: a term **Error report**: what one is, in two or three sentences, and `_Avoid_: crash report, telemetry, log` (it is none of those). Keep it apart from the route report, which a commuter sends on purpose. Don't add to `scripts/checks/glossary-words.json`: those words are right elsewhere.
4. **Operations,** `docs/operations.md`:
   - Where everything lives: the Cloudflare row gains the `para_errors` and `para_errors_preview` datasets, the `ERROR_LIMIT` and `ERROR_ALL_LIMIT` bindings and the WAF rule "Stop error reports" on the `para.ph` zone (off); the GitHub row gains the repository secret `CLOUDFLARE_ANALYTICS_TOKEN` (error-reports.yml).
   - Costs and limits: an Analytics Engine row (Workers Paid: 10 million data points written and 1 million read queries a month included, then $0.25 and $1.00 a million; not billed yet; read 2026-12-22).
   - Runbooks: "An error alarm opened" (an issue labelled `error-alarm`: open it, find the build and the page, reproduce on that browser family, fix, and the alarm closes itself after 7 days quiet; to mute a fingerprint that is not ours or not worth fixing, close it with the label `wontfix`) and "Error reports are flooding" (Cloudflare → `para.ph` → Security → WAF → turn on "Stop error reports"; turn it off once the fix is out).
   - Rotating a key: the analytics read token.
   - Don't touch the Supabase row's "Free": that is ready-for-100k 01's to correct, with the owner's tier.
5. **The privacy paragraph,** the spec's "Privacy text":
   - Append it to `.scratch/ready-for-100k/issues/06-privacy-policy-draft.md` under `## Comments`, dated, for the owner to add to the policy document.
   - Hand it to launch-v1 ticket 02 (`/privacy` and `/terms`): append a dated comment to `.scratch/launch-v1/issues/02-privacy-and-terms-pages.md` that error reports ship before launch and the page must carry this paragraph, with a link to the spec. If another session is building that ticket at the time, ask the coordinator to pass it on instead.

## Files it touches

`docs/adr/0020-…md` (new), `docs/adr/0001-…md`, `docs/adr/0004-…md`, `CONTEXT.md`, `docs/operations.md`, `.scratch/ready-for-100k/issues/06-privacy-policy-draft.md`, `.scratch/launch-v1/issues/02-privacy-and-terms-pages.md` (a comment only).

## Acceptance checks

- `npx prettier --check` on the changed files and `node scripts/docs/architecture.mjs --check` pass here; the glossary check on CI (on Windows it passes without running: let CI's answer stand).
- No sentence promises more than the spec: nothing says "no data at all" or "nothing leaves the phone" about the public map any more.

## Comments

- 2026-12-22: the owner's three questions are not answered, so ADR 0020 lists them as proposed. Once they are, move each into its "Decision", and correct the runbook "An error alarm opened" and the privacy paragraph's last sentence if the alarms are not public issues. The glossary's **Error report** sits under "Planned, decided, not built": ticket 03 moves it to "People and surfaces" when the pages send.
