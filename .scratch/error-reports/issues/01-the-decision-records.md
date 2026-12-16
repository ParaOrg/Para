# 01: The decision's records

Status: ready-for-agent
Type: task
Who: Sonnet
Blocked by: none

## What to write

Docs only. The records the code in 02 to 04 will point at. Read `../spec.md` first; every sentence here must match it.

1. **ADR 0016,** `docs/adr/0016-pages-send-anonymous-error-reports.md`, `status: accepted`, `date: 2026-12-16`, in the shape of the others:
   - The decision: every page (the public map, the studio, the contributor page) sends a short anonymous error report to `/api/errors` on the site's own Worker, which keeps it in Workers Analytics Engine for three months. Option B of ready-for-100k 08, the owner's choice of 2026-12-16, over Sentry.
   - What a report carries and never carries: the spec's "The promise", as a short list.
   - Consequences: the public map now sends one thing, and only this; reports cost Worker requests, so the public map's share depends on the Workers plan; the emergency stop is a WAF rule; the owner reads them as GitHub issues, made hourly by `error-reports.yml` with the watch's issue code.
2. **Amend ADR 0001 and ADR 0004** with a dated line each (`## Amendment, 2026-12-16`) pointing to 0016: the public map still never sends a coordinate, an identity or a request to the database; it now sends an anonymous error report when something fails. Don't rewrite their bodies.
3. **The glossary,** `CONTEXT.md`: a term **Error report**: what one is, in two or three sentences, and `_Avoid_: crash report, telemetry, log` (it is none of those). Keep it apart from the route report, which a commuter sends on purpose. Don't add to `scripts/checks/glossary-words.json`: those words are right elsewhere.
4. **Operations,** `docs/operations.md`:
   - Where everything lives: the Cloudflare row gains the `para_errors` and `para_errors_preview` datasets and the `ERROR_LIMIT` binding; the GitHub row gains the repository secret `CLOUDFLARE_ANALYTICS_TOKEN` (error-reports.yml).
   - Costs and limits: an Analytics Engine row (free 100,000 points written and 10,000 queries a day; Paid 10 million and 1 million a month; not billed yet; read 2026-12-16).
   - Runbooks: "An error alarm opened" (open the issue, find the build and the page, reproduce on that browser family, fix, and the alarm closes itself after 7 days quiet) and "Error reports are flooding" (turn on the WAF rule "Stop error reports"; turn it off once the fix is out).
   - Rotating a key: the analytics read token.
5. **The privacy paragraph:** append it to `.scratch/ready-for-100k/issues/06-privacy-policy-draft.md` under `## Comments`, dated, for the owner to add to the policy document. The words are in the spec, "Privacy text".

## Files it touches

`docs/adr/0016-…md` (new), `docs/adr/0001-…md`, `docs/adr/0004-…md`, `CONTEXT.md`, `docs/operations.md`, `.scratch/ready-for-100k/issues/06-privacy-policy-draft.md`.

## Acceptance checks

- `npm run format:check`, `npm run check:glossary` and `npm run docs:architecture:check` pass (on Windows the glossary check passes without running: let CI's answer stand).
- No sentence promises more than the spec: nothing says "no data at all" or "nothing leaves the phone" about the public map any more.

## Comments
