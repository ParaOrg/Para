# 02: The Worker's /api/errors

Status: ready-for-agent
Type: task
Who: Opus (Cloudflare: always Opus, `docs/agents/how-we-work.md`)
Blocked by: none

## What to build

`POST /api/errors` on the site's Worker, `para`, writing each note to Workers Analytics Engine. Read `../spec.md` ("Where it lives", "Storage", "Abuse limits") first, then `workers/site/README.md` and `workers/site/src/report.ts`, whose shape this follows.

1. **The schema,** `src/shared/lib/error-report-schema.ts` (Zod; the page imports its types only, ticket 03):
   - `errorNoteSchema`: `page` (`public-map` | `studio` | `contribute` | `contributor-app`), `kind` (`error` | `rejection` | `boundary` | `webgl-none` | `map-style` | `webgl-lost` | `map-timeout`), `name` (≤ 60), `message` (≤ 300), `stack` (≤ 2,000, optional), `build` (≤ 16, `[0-9a-z-]`), `count` (1–50), `firstAfterS` (0–86,400), `share` (0 < share ≤ 1), and `device`: `pixelRatio` (`1` | `1.5` | `2` | `3`), `pointer` (`coarse` | `fine`), `memory` (`≤2` | `4` | `≥8` | `unknown`), `gpu` (the spec's families, or `unknown`), `isInstalled` (boolean).
   - `errorReportBatchSchema`: `{ notes: errorNote[] }`, 1 to 5 notes. Unknown fields are stripped.
2. **The scrub,** `src/shared/utils/error-scrub.ts`: pure functions, no DOM, the rules in the spec's "The scrub". `scrubMessage`, `scrubStack`, `isForeignError` (extension frames, `Script error.`, `ResizeObserver loop`). Ticket 03's page uses the same file.
3. **The handler,** `workers/site/src/errors.ts`: `handleErrors(request, deps)` with `deps` = `{ channelOf(host), isAllowed(), write(point) }`, so the unit checks stand in for the host, the limiter and Analytics Engine, as `report.ts`'s do. The checks in the spec's order; always 204 with no body once past them.
4. **Beside it:**
   - `workers/site/src/error-fingerprint.ts`: FNV-1a, the normalised `page | kind | name | message` (spec, "The fingerprint").
   - `workers/site/src/browser-family.ts`: `User-Agent` → `{ browser, browserMajor, os, osMajor }` from a short fixed list (Chrome, Samsung Internet, Firefox, Safari, Edge, Opera, Facebook's in-app browser, Android WebView, other; Android, iOS, Windows, macOS, Linux, ChromeOS, other) and `isBot`. Hand-written: no npm package.
   - `workers/site/src/error-point.ts`: a note and its family → the data point (`indexes`, `blobs`, `doubles`, spec, "The data point").
5. **Wiring,** `workers/site/src/index.ts`: route `/api/errors` to it before the report's secrets check (reports need no secret). `Env` gains `ERRORS?: { writeDataPoint(point: …): void }` and `ERROR_LIMIT`. The address goes to the limiter only, never stored or logged, as with `REPORT_LIMIT` (Q196).
6. **`wrangler.jsonc`:**
   - `analytics_engine_datasets`: `ERRORS` → `para_errors`.
   - `ratelimits`: `ERROR_LIMIT`, `namespace_id` `"1002"`, 10 a minute.
   - Previews write to `para_errors_preview`. Find out from wrangler's documentation whether a `previews` block that names one binding must then name all of them (the tiles Worker's restates its R2 and vars): if so, restate `REPORT_LIMIT` and `ERROR_LIMIT` there too. Say in the PR what you found and where.
   - Update the file's header comment.
7. **`workers/site/README.md`:** a `/api/errors` section in the shape of `/api/report`'s: the checks and their answers, what is written and what never is, and the owner's steps 2 and 4 from the spec.

## Rules

- No new npm package. `zod` is already in the Worker's bundle through the route report's schema.
- Nothing logs a request's body, its user-agent or its address. An unexpected failure logs one fixed line, as `report.ts` does.
- `/api/report`'s code and answers don't change. Its unit checks still pass untouched.
- The point is written with `writeDataPoint` and not awaited; a throw from it is caught and the answer is still 204.

## Tests

- `tests/unit/error-scrub-test.mjs`: each scrub rule, with a coordinate, a UUID, an email, a long quoted string, a share link with a query, an extension frame and a cross-origin frame; a message that is already clean comes back unchanged.
- `tests/unit/error-fingerprint-test.mjs`: the same bug with different numbers or quoted values is one fingerprint; another page or kind is another; stable across runs.
- `tests/unit/errors-worker-test.mjs`, like `report-worker-test.mjs`: each answer (405, 415, 403 cross-site, 429, 413 by header and by bytes, 400 shape, 204 written), a bot and an unknown host kept nothing, a missing `ERRORS` binding still 204, five notes are five points, the user-agent's full text is in no point, and the stand-in limiter saw the address while no point holds it.
- `tests/unit/browser-family-test.mjs`: a fixed list of real user-agent strings (budget Android Chrome, Samsung Internet, iOS Safari, Windows Edge, Facebook's in-app browser, Android WebView, Googlebot, HeadlessChrome).

## Acceptance checks

- `npm run typecheck` (with `tsc -p workers/site`) and `npm run test:unit` pass; CI's build job passes.
- On the PR's Preview: `curl -s -o /dev/null -w '%{http_code}' -X POST <preview>/api/errors -H 'content-type: text/plain' --data '{"notes":[]}'` answers 400, and a valid one-note body answers 204. With an Analytics Engine read token, `SELECT count() FROM para_errors_preview` shows it (or the owner checks it in the dashboard).
- The PR lists the owner's steps it needs, and whether the deploy token needed another permission for the binding (if the first Preview deploy fails on it, the error names it).

## Comments
