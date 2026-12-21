# 03: The page's reporter

Status: needs-info (owner: where does the reporter's 1 kB go? `../spec.md`, owner question 1)
Type: task
Who: Opus
Blocked by: 02; owner question 1
Launch: needed. Reaches `main` only once owner question 2 is answered and the privacy text names error reports

## The question for the owner

The reporter is about 1 kB gzipped and must arrive with the page's first script. Staging's build of 2026-12-21 left 0.5 kB in the `shared` chunk (79.5 of 80) and 0.7 kB in the 420 kB budget (419.3). Put it in a chunk of its own with its own 2 kB cap, outside the 420 (recommended), raise `shared` to 81 and the total to 421, or win the bytes back first? Once answered, this is `ready-for-agent` with step 5 below set to the answer.

## What to build

The module that catches what fails on a page and sends it to `/api/errors`, started by the public map and the studio. Read `../spec.md` ("The promise", "The hosts, since para.ph", "The page's side") first.

1. **The build's version.** `vite.config.ts` defines `__PARA_BUILD__`: `git rev-parse --short HEAD`, else `local`. Not `GITHUB_SHA`: on a pull request that is GitHub's merge commit, while `deploy.yml` checks out and builds the branch's own head (`ref: github.event.pull_request.head.sha`). Declare it in `src/vite-env.d.ts` beside `__PARA_NOTES_RELEASE__`. Check that the inline-script hashes and the build guards don't change with it (it lands in hashed chunks only).
2. **The reporter,** `src/shared/lib/error-reports.ts`:
   - `startErrorReports(page)`: does nothing in development or where `reportChannelOf(location.hostname)` (02) is null. Otherwise listens to `window`'s `error` and `unhandledrejection`. No sampling: every visit reports (the spec's "Cost").
   - `reportError(error, kind)`: for the error boundary and the map (ticket 04). A no-op until started.
   - Each failure: dropped if `isForeignError`; else scrubbed with `src/shared/utils/error-scrub.ts`; deduped by kind, name and message (count up, at most 10 different a visit); queued with the device class (pixel ratio, `(pointer: coarse)`, `navigator.deviceMemory` bucket, `(display-mode: standalone)`), the build, the page and the seconds since the page opened.
   - Sending: the spec's rules (5 s after the first, and on `visibilitychange` hidden and `pagehide`; at most 3 sends of 5 notes; `sendBeacon` with a string to the same origin's `/api/errors`, else `fetch` with `keepalive`; no retries; nothing stored).
   - Imports `errorReportBatchSchema`'s types with `import type` only: no Zod at run time here. No user-agent parsing on the phone.
   - It must never throw, and never report its own failure (a guard against a loop).
3. **The error boundary,** `src/shared/ui/error-boundary.tsx`: `componentDidCatch` also calls `reportError(error, 'boundary')`. The console line and `onCatch` stay as they are.
4. **The two launch pages:** `src/app/public-map/main.tsx` and `src/app/studio/main.tsx` call `startErrorReports('<page>')` first thing, before the root renders. Not the contributor page (off in production for launch, the owner, 2026-12-22) and not its APK build: ticket 06.
5. **The weight,** as the owner answers question 1. For A: a manual chunk `error-reports` in `vite.config.ts`, above `shared` in the groups and kept out of `shared`'s test, with a check in `scripts/checks/build/` that it is named, loaded by the public page, holds only the reporter, the scrub and the channel, and is under 2 kB gzipped (the shape of `route-cards-weight.mjs`). For B: raise `SHARED_MAX_GZ_KB` and `shared`'s `maxGzKb` with a dated line in `build-weight.mjs`'s comment, as the 420 raise has. Either way the PR says the public page's first-load gzipped sizes before and after, from CI's build log.

## Rules

- `src/shared/` imports nothing from `features/` or `app/`.
- The page's location (beyond its hostname, for the channel), its address's query and fragment, and anything from storage never enter a note. A reviewer should be able to check that from this one file and the scrub.
- The browser suites run on `localhost` and `vite preview`: the reporter is off there, so no suite sends a report. `tests/e2e/lib/policy.mjs`'s content policy check still passes.

## Tests

- `tests/unit/error-reports-test.mjs`, with stand-ins for `window`, `navigator.sendBeacon`, `document.visibilityState` and the clock: off in development, on `localhost` and on the old address; dedupe and the count; the 10-note and 3-send caps; batches of at most 5; a hidden page sends; an extension's error is dropped; a coordinate, a UUID and a query string never appear in what was sent; a throwing `sendBeacon` falls back to `fetch`, and a throwing `fetch` is swallowed without reporting itself.
- Storybook: the error boundary's stories still pass (the reporter is off there).

## Acceptance checks

- Light checks here; `npm run check` and the browser suites on CI pass, and the PR says the public page's first-load sizes before and after.
- On the PR's Preview: throw from the console (`setTimeout(() => { throw new Error('error report check 1234.56789') })`), hide the tab, and the request to `/api/errors` carries `<n>` in place of the number and nothing else from the page; it answers 204. The same on the Preview's `/studio/`.
- Before this reaches `main`: the owner's answer to question 2, and the privacy paragraph in the policy (launch-v1 02). Ask the coordinator.

## Comments
