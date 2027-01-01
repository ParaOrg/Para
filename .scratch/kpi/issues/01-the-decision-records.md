# 01: The decision's records

Status: needs-info (the owner approves the plan, `../spec.md`, and answers its questions)
Type: task
Who: Sonnet
Blocked by: the owner's approval

## What to write

Docs only. Read `../spec.md` and [ADR 0024](../../../docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md) first.

1. **ADR 0024:** `status: accepted`, the day the owner approved, and the answers to the spec's questions where they differ from what it proposes. Take out "proposed" in its text.
2. **ADR 0001:** an amendment: the public map sends a third thing, usage counts, with no coordinate and no identity, and still never calls the database. Bring its opening note ("will send two things") up to date.
3. **ADR 0004:** an amendment, as ADR 0020 made one: the public map also sends usage counts, which hold no location: at most that no Para route was near, never that one was.
4. **ADR 0023:** an amendment to "The apps read only the published map and the tiles": they also send the daily note to `para.ph`.
5. **`CONTEXT.md`:**
   - A new term, **Usage counts**, under "Planned, decided, not built", beside Error report: the anonymous numbers the app or the public map sends Para about how it was used. _Avoid_: analytics, tracking, telemetry.
   - **Commuter** says "no account, no permission, no tracking". Keep it, and say that Para counts use without knowing whose it is, with the ADR's link.
6. **`docs/operations.md`:** the dataset in "Where everything lives" and "Costs and limits", and two runbooks: "Usage counts are flooding" (the WAF rule) and "The usage digest didn't come".
7. **The policy's paragraph:** hand it to launch-v1 ticket 02 and ready-for-100k ticket 06 as a comment, as error-reports 01 did, in the words the owner approved.
8. **The store ticket:** a comment on `.scratch/commuter-app/issues/07-store-testing.md` pointing at the spec's Data safety answers.

## Acceptance checks

- `npm run check:glossary` passes, and every sentence matches the spec.

## Comments
