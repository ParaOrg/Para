# 02: The Worker's /api/counts

Status: built by the pull request from `claude/kpi-02-worker`, 2027-01-01; production keeps nothing until the change that publishes the privacy policy turns it on (`workers/site/README.md`, "Turning production's counts on")
Type: task
Who: Opus (Cloudflare: always Opus, `docs/agents/how-we-work.md`)
Blocked by: none

## What to build

`POST /api/counts` on the site's Worker, `para`, writing each note to Workers Analytics Engine. Read `../spec.md` ("The note", "The Worker", "Keeping and reading it") first, then `workers/site/src/errors.ts`, whose shape this follows.

1. **The schema,** `src/shared/lib/usage-note-schema.ts` (Zod): the spec's table. Whole numbers with their ceilings, fixed lists, `day` a real date. `version` is the app's `^\d{1,3}\.\d{1,3}\.\d{1,3}$` for `android` and git's short id, `^[0-9a-f]{10,16}$`, for `website`: the error reports' wider rule would take a word. A part no more than its whole, but for the website's `nearEmpty`, which may pass `opens`: a visit's later notes have `opens: 0`. A field the source doesn't send is refused from it. Unknown fields are dropped.
2. **The channel:** the error reports' host table, with a production switch of its own beside `PRODUCTION_CHANNEL` in `src/shared/config/report-channel.ts`, off, and holding for `para.ph` alone. It is turned on in the change that publishes a policy naming usage counts, and not before. Write no second copy of the table.
3. **The handler,** `workers/site/src/counts.ts`, with the host, the limits, the clock and the write passed in, as `errors.ts` has them. The same checks in the same order, the 1 KB cap with `readBoundedText`, then the day: no more than 30 days back, not after today in Manila, and before today for the app. The website's is today or yesterday.
4. **The row,** `workers/site/src/count-point.ts`: the spec's columns.
5. **The wiring,** `workers/site/src/index.ts`, beside `/api/errors`. The sender's key is `callerKey` (`workers/tiles/src/rate-limit.ts`). A missing binding: 204, nothing kept.
6. **`wrangler.jsonc`:** `COUNTS` → `para_counts`; `COUNT_LIMIT` (`1030`, 30 a minute) and `COUNT_ALL_LIMIT` (`1031`, 600 a minute). Under `previews`: `para_counts_preview`, `1032` and `1033`. Check that no open pull request has taken those numbers.
7. **`workers/site/README.md`:** a section in the shape of `/api/errors`'s, and the promise to the apps: a note's shape only gains fields, and shape 1 is read for as long as a store version sends it.

## Rules

- No new package. Nothing logs the body, the address or the user-agent.
- `/api/errors` and `/api/report` keep their code's behaviour and their answers.

## Tests

- `tests/unit/counts-worker-test.mjs`: each refusal and its status; each limit asked with the right key; a day 30 and 31 days back, today, tomorrow and 30 February, at both sides of Manila's midnight; a missing binding; production switched off keeps nothing; switched on, `para.para-ph-info.workers.dev` still keeps nothing; the row's columns by place; the address and the user-agent in no row.
- `tests/unit/usage-note-schema-test.mjs`: **no field takes a free word, a coordinate or a UUID**; an unknown field is in no row; every ceiling; `searchesNone` over `searches` refused; a website note with `firstDay` refused, and one with `opens: 0` and `nearEmpty: 1` taken; `cubao` and `14-5995-121` refused as a `version`.

## Acceptance checks

- On the Preview, a good note answers 204 and is in `para_counts_preview`; one with a coordinate for its `version` answers 400.
- Production answers 204 and keeps nothing.

## Comments

- 2027-01-01, the build: the Preview's acceptance check is still open. Every Preview and staging are behind a Cloudflare Access login, which answers a note sent without one 302, so the session couldn't send one or read the dataset. The same Worker was run in Cloudflare's local runtime (`wrangler dev`) instead: a good note 204, a coordinate as its `version` 400, today's day from the app 400, over 1 KB 413, and 429 past 30 in a minute.
- Beyond the ticket: a production version's own address (`<version>-para…workers.dev`) looks like a Preview's but writes to production's dataset, so staging and preview counts are kept only where `IS_PREVIEW` is set (`workers/site/src/count-channel.ts`). `/api/errors` has the same gap, and was left as it is.
