# 03: The page's reporter

Status: ready-for-agent
Type: task
Who: Opus
Blocked by: 02

## What to build

The module that catches what fails on a page and sends it to `/api/errors`, started by the public map, the studio and the contributor page. Read `../spec.md` ("The promise", "The page's side") first.

1. **The build's version.** `vite.config.ts` defines `__PARA_BUILD__`: the commit's short id, from `GITHUB_SHA` in Actions (`deploy.yml` builds the branch's own head) or `git rev-parse --short HEAD`, else `local`. Declare it in `src/vite-env.d.ts` beside `__PARA_NOTES_RELEASE__`. Check that the inline-script hashes and the build guards don't change with it (it lands in hashed chunks only).
2. **The reporter,** `src/shared/lib/error-reports.ts`:
   - `startErrorReports(page)`: does nothing in development or on a host that is not one of the spec's three channels. Otherwise draws the visit's sample once (`ERROR_REPORT_SHARE`, a per-page constant: the public map 1 if the owner has turned on Workers Paid, else 0.25; the others 1) and listens to `window`'s `error` and `unhandledrejection`.
   - `reportError(error, kind)`: for the error boundary and the map (ticket 04). A no-op until started, and when sampled out.
   - Each failure: dropped if `isForeignError`; else scrubbed with `src/shared/utils/error-scrub.ts`; deduped by kind, name and message (count up, at most 10 different a visit); queued with the device class (pixel ratio, `(pointer: coarse)`, `navigator.deviceMemory` bucket, `(display-mode: standalone)`), the build, the page and the seconds since the page opened.
   - Sending: the spec's rules (5 s after the first, and on `visibilitychange` hidden and `pagehide`; at most 3 sends of 5 notes; `sendBeacon` with a string, else `fetch` with `keepalive`; no retries; nothing stored).
   - Imports `errorReportBatchSchema`'s types with `import type` only: no Zod at run time here. No user-agent parsing on the phone.
   - It must never throw, and never report its own failure (a guard against a loop).
3. **The error boundary,** `src/shared/ui/error-boundary.tsx`: `componentDidCatch` also calls `reportError(error, 'boundary')`. The console line and `onCatch` stay as they are.
4. **The three pages:** `src/app/public-map/main.tsx`, `src/app/studio/main.tsx` and `src/app/contribute/main.tsx` call `startErrorReports('<page>')` first thing, before the root renders. Not in the contributor app's build (`mode === 'apk'`): that's ticket 06.
5. **The budget.** Measure what the public page's shared chunk gains (`npm run build`'s weight line). Expected about 1 kB gzipped. If the shared group would pass 420 kB, stop and tell the coordinator with the number; don't raise `SHARED_MAX_GZ_KB` yourself.

## Rules

- `src/shared/` imports nothing from `features/` or `app/`.
- The page's location, its address's query and fragment, and anything from storage never enter a note. A reviewer should be able to check that from this one file and the scrub.
- The browser suites run on `localhost` and `vite preview`: the reporter is off there, so no suite sends a report. `tests/e2e/lib/policy.mjs`'s content policy check still passes.

## Tests

- `tests/unit/error-reports-test.mjs`, with stand-ins for `window`, `navigator.sendBeacon`, `document.visibilityState` and the clock: off in development and on an unknown host; dedupe and the count; the 10-note and 3-send caps; batches of at most 5; a hidden page sends; a sampled-out visit sends nothing; an extension's error is dropped; a coordinate, a UUID and a query string never appear in what was sent; a throwing `sendBeacon` falls back to `fetch`, and a throwing `fetch` is swallowed without reporting itself.
- Storybook: the error boundary's stories still pass (the reporter is off there).

## Acceptance checks

- `npm run check` passes, and the PR says the shared chunk's gzipped size before and after.
- On the PR's Preview: throw from the console (`setTimeout(() => { throw new Error('error report check 1234.56789') })`), hide the tab, and the request to `/api/errors` carries `<n>` in place of the number and nothing else from the page; it answers 204.
- The owner's privacy paragraph (spec, owner step 5) is in the policy before this reaches `main`. Ask the coordinator.

## Comments
