# 02: The Worker's /api/errors

Status: built by the draft pull request from `claude/error-reports-02-worker`, 2026-12-22; not to be merged until the owner has turned on Analytics Engine
Type: task
Who: Opus (Cloudflare: always Opus, `docs/agents/how-we-work.md`)
Blocked by: none (owner step 1, Analytics Engine on, before the Preview check below)
Launch: needed

## What to build

`POST /api/errors` on the site's Worker, `para`, writing each note to Workers Analytics Engine. Read `../spec.md` ("Where it lives", "Storage", "The hosts, since para.ph", "Abuse limits") first, then `workers/site/README.md` and `workers/site/src/report.ts`, whose shape this follows.

1. **The channel,** `src/shared/config/report-channel.ts`: `reportChannelOf(hostname)` → `'production' | 'staging' | 'preview' | null`, the spec's host table, lower-cased and without a trailing dot as `isComingSoonHost` does. Pure; the page (03) and the Worker both use it. The Preview pattern: if #1617 has landed, import its `isPreviewHost` from `workers/site/src/hosts.ts`; if not, write the pattern here once and say in the PR which of the two should import the other (the spec's note under the host table).
2. **The schema,** `src/shared/lib/error-report-schema.ts` (Zod; the page imports its types only, ticket 03):
   - `errorNoteSchema`: `page` (`public-map` | `studio`; ticket 06 adds the Record tab's name when it comes), `kind` (`error` | `rejection` | `boundary` | `preload` | `webgl-none` | `map-style` | `webgl-lost` | `map-timeout` | `data` | `query`), `name` (an identifier, matching `^[A-Za-z_$][A-Za-z0-9_$.]{0,59}$`; the page turns any other name into `Error`), `message` (≤ 300), `stack` (≤ 2,000, optional), `build` (≤ 16, `[0-9a-z-]`), `count` (1–50), `firstAfterS` (0–86,400), and `device`: `pixelRatio` (`1` | `1.5` | `2` | `3`), `pointer` (`coarse` | `fine`), `memory` (`≤2` | `4` | `≥8` | `unknown`), `gpu` (the spec's families, or `unknown`), `isInstalled` (boolean), and `zoomed` (optional boolean, ticket 04's). No sampling share: the plan dropped it with Workers Paid.
   - `errorReportBatchSchema`: `{ notes: errorNote[] }`, 1 to 5 notes. Unknown fields are stripped.
3. **The scrub,** `src/shared/utils/error-scrub.ts`: pure functions, no DOM, the rules in the spec's "The scrub" (every quoted string replaced, whatever its length). `scrubMessage`, `scrubStack`, `isForeignError` (extension frames, `Script error.`, `ResizeObserver loop`). Ticket 03's page uses the same file.
4. **The handler,** `workers/site/src/errors.ts`: `handleErrors(request, deps)` with `deps` = `{ channelOf(host), isAllowed(), isAllAllowed(), write(point) }`, so the unit checks stand in for the host, the limiter and Analytics Engine, as `report.ts`'s do. The checks in the spec's order; always 204 with no body once past them.
5. **Beside it:**
   - `workers/site/src/error-fingerprint.ts`: the hash of the normalised `page | kind | name | message` (spec, "The fingerprint").
   - `workers/site/src/browser-family.ts`: `User-Agent` → `{ browser, browserMajor, os, osMajor }` from a short fixed list (Chrome, Samsung Internet, Firefox, Safari, Edge, Opera, Facebook's in-app browser, Android WebView, other; Android, iOS, Windows, macOS, Linux, ChromeOS, other) and `isBot`. Hand-written: no npm package.
   - `workers/site/src/error-point.ts`: a note and its family → the data point (`indexes`, `blobs`, `doubles`, spec, "The data point").
6. **Wiring,** `workers/site/src/index.ts`: route `/api/errors` to it after the old-address and signboard lines and before `pathname !== '/api/report'`'s 404 and the report's secrets check (reports need no secret). `Env` gains `ERRORS?: { writeDataPoint(point: …): void }`, `ERROR_LIMIT?` and `ERROR_ALL_LIMIT?` (optional: a Preview may lack any, and then the answer is 204, nothing kept). The address goes to the limiter only, never stored or logged, as with `REPORT_LIMIT` (Q196). Update the file's header comment. If the lift (launch-v1 01) is open at the same time, both touch `index.ts`: keep this change to the one route and its `Env` lines so the merge is trivial.
7. **`wrangler.jsonc`:**
   - `analytics_engine_datasets`: `ERRORS` → `para_errors`.
   - `ratelimits`: `ERROR_LIMIT`, `namespace_id` `"1010"`, 60 a minute per address (CGNAT: many phones share one address; the spec's "Abuse limits"); and `ERROR_ALL_LIMIT`, `"1011"`, 120 a minute, keyed by the constant `all`. Not `"1002"` to `"1004"`: the paused route-votes PR #1558 claims them for `/api/vote`.
   - `previews`: `analytics_engine_datasets` `ERRORS` → `para_errors_preview`, and `ratelimits` `ERROR_LIMIT` and `ERROR_ALL_LIMIT`. Previews inherit no binding (Cloudflare's Previews documentation, "Configuration", read 2026-12-22), so this is where they get one; `REPORT_LIMIT` stays out of it, as today, since a Preview has no `REPORT_DB` and answers the route report 503 before it asks the limiter. Rewrite the block's comment to say why these two are there and the signboards' bucket is not.
   - Update the file's header comment.
8. **`workers/site/README.md`:** a `/api/errors` section in the shape of `/api/report`'s: the checks and their answers, the hosts and their channels, what is written and what never is, and the owner's steps 1 and 3 from the spec.

## Rules

- No new npm package. `zod` is already in the Worker's bundle through the route report's schema.
- Nothing logs a request's body, its user-agent, its cookies or its address. An unexpected failure logs one fixed line, as `report.ts` does.
- `/api/report`'s code and answers don't change. Its unit checks still pass untouched.
- The point is written with `writeDataPoint` and not awaited; a throw from it is caught and the answer is still 204.
- Workers bundle budget: the Worker has no weight check of its own; say its bundle size before and after in the PR (`wrangler deploy --dry-run --outdir`).

## Tests

- `tests/unit/report-channel-test.mjs`: each row of the spec's host table, upper case and a trailing dot, `www.para-commute.org`, `localhost`, and a look-alike (`para.ph.example.com`, `staging-para.evil.workers.dev`).
- `tests/unit/error-scrub-test.mjs`: each scrub rule, with a coordinate, a UUID, an email, a short and a long quoted string in each kind of quote, a share link with a query, an extension frame and a cross-origin frame; a message that is already clean comes back unchanged.
- `tests/unit/error-fingerprint-test.mjs`: the same bug with different numbers or quoted values is one fingerprint; another page or kind is another; stable across runs.
- `tests/unit/errors-worker-test.mjs`, like `report-worker-test.mjs`: each answer (405, 415, 403 cross-site, 429 from either limiter, 413 by header and by bytes, 400 shape, a name that is not an identifier 400, 204 written), the global limiter asked with the key `all` and the per-address one with the address, a bot, the old address and an unknown host kept nothing, a missing `ERRORS`, `ERROR_LIMIT` or `ERROR_ALL_LIMIT` binding still 204, five notes are five points, the user-agent's full text is in no point, and the stand-in limiter saw the address while no point holds it.
- `tests/unit/browser-family-test.mjs`: a fixed list of real user-agent strings (budget Android Chrome, Samsung Internet, iOS Safari, Windows Edge, Facebook's in-app browser, Android WebView, Googlebot, HeadlessChrome).

## Acceptance checks

- Light checks here (`npx tsc --noEmit -p .`, `npx tsc --noEmit -p workers/site`, the five unit checks); CI's build job passes.
- On the PR's Preview (`<branch>-para.para-ph-info.workers.dev`): `curl -s -o /dev/null -w '%{http_code}' -X POST <preview>/api/errors -H 'content-type: text/plain' --data '{"notes":[]}'` answers 400, and a valid one-note body answers 204. With an Analytics Engine read token, `SELECT count() FROM para_errors_preview` shows it (or the owner checks it in the dashboard).
- `wrangler preview`'s output names no missing binding.
- The PR lists the owner's steps it needs, and whether the deploy token needed another permission for the binding (if the first Preview deploy fails on it, the error names it).

## Comments

- 2026-12-22, where the build differs from the text above:
  - The Previews' two limits have namespaces of their own, `"1012"` and `"1013"`. Bindings with one `namespace_id` share its counts across the account's Workers (Cloudflare's Rate Limiting documentation, read 2026-12-22), so a Preview on `"1011"` would use up production's 120 a minute.
  - The fingerprint makes each run of digits one `0`, and the scrub's `<n>` too, not each digit: else 9 and 10 seconds would be two bugs.
  - A note `isForeignError` names is dropped by the Worker too.
- 2026-12-22, after the review:
  - The body is read piece by piece and dropped past 8 KB, so a large one that doesn't say its size is never read to its end.
  - The scrub removes more (`../spec.md`, "The scrub"). `scrubStack` and `isForeignError` moved to `src/shared/utils/error-stack.ts`, and the quotes to `quoted-text.ts`.
  - The number in `Minified React error #N` is kept, in the message and in the fingerprint.
  - The graphics family and `zoomed` are written for map failures only.
  - The fingerprint is the first 32 hex characters of SHA-256, not 32-bit FNV-1a: a message made to match a real error's took 0.1 s to find.
