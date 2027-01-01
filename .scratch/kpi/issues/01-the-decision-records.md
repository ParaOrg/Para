# 01: The decision's records

Status: built by the pull request from `claude/kpi-01-records`, 2027-01-01
Type: task
Who: Sonnet
Blocked by: none

## What to write

Docs only. ADR 0024 itself is accepted already. Read `../spec.md` and [ADR 0024](../../../docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md) first.

1. **ADR 0001:** an amendment: the public map sends a third thing, usage counts, with no coordinate and no identity, and still never calls the database. Bring its opening note ("will send two things") up to date.
2. **ADR 0004:** an amendment, as ADR 0020 made one: the public map also sends usage counts, which hold no location: at most that no Para route was near, never that one was.
3. **ADR 0023:** an amendment to "The apps read only the published map and the tiles": they also send the daily note to `para.ph`.
4. **`CONTEXT.md`:**
   - A new term, **Usage counts**, under "Planned, decided, not built", beside Error report: the anonymous numbers the app or the public map sends Para about how it was used. _Avoid_: analytics, tracking, telemetry.
   - **Commuter** says "no account, no permission, no tracking". Keep it, and say that Para counts use without knowing whose it is, with the ADR's link.
5. **`docs/operations.md`:** the dataset in "Where everything lives" and "Costs and limits", and two runbooks: "Usage counts are flooding" (the WAF rule) and "The usage digest didn't come". The private repository `para-numbers` too, and its token beside the error reports' in "Rotating a key", once the owner has made them. And the rule that no number from a digest is written in this repository.
6. **The policy's paragraph:** hand it to launch-v1 ticket 02 and ready-for-100k ticket 06 as a comment, as error-reports 01 did, in the spec's words, for the owner to rewrite.
7. **The store ticket:** a comment on `.scratch/commuter-app/issues/07-store-testing.md` pointing at the spec's Data safety answers.

## Acceptance checks

- `npm run check:glossary` passes, and every sentence matches the spec.

## Comments
