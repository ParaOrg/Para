# 03: The page's reporter

Status: built by the pull request from `claude/error-reports-03-reporter`, 2026-12-22; not to reach `main` before the privacy policy covers error reports
Type: task
Who: Opus
Blocked by: 02
Launch: needed. Reaches `main` before Coming soon lifts, once the privacy text names error reports (the owner, 2026-12-22)

## The owner's answer (2026-12-22)

**A chunk of its own**, loaded with the page's first script and capped at 2 kB gzipped, 04's bytes counted in it: step 5's A. The question was:

The reporter is about 1 kB gzipped and must arrive with the page's first script; 04's map watching adds a few hundred bytes. Staging's build of 2026-12-21 left 0.5 kB in the `shared` chunk (79.5 of 80) and 0.8 kB in the 420 kB budget (419.2 of 420). Put both in a chunk of their own, loaded with the page's first script and capped at 2 kB, outside the 420 (recommended), raise `shared` to 81.5 and the total to 421.5, or win the bytes back first?

## What to build

The module that catches what fails on a page and sends it to `/api/errors`, started by the public map and the studio. Read `../spec.md` ("The promise", "The hosts, since para.ph", "The page's side") first.

1. **The build's version.** `vite.config.ts` defines `__PARA_BUILD__`: `git rev-parse --short HEAD`, else `local`. Not `GITHUB_SHA`: on a pull request that is GitHub's merge commit, while `deploy.yml` checks out and builds the branch's own head (`ref: github.event.pull_request.head.sha`). Declare it in `src/vite-env.d.ts` beside `__PARA_NOTES_RELEASE__`. Check that the inline-script hashes and the build guards don't change with it (it lands in hashed chunks only).
2. **The reporter,** `src/shared/lib/error-reports.ts`:
   - `startErrorReports(page)`: does nothing in development or where `reportChannelOf(location.hostname)` (02) is null. Otherwise listens to `window`'s `error` and `unhandledrejection`, and to `vite:preloadError` (kind `preload`: a chunk fetched on demand that is gone, as after a release). It doesn't call `preventDefault` on that event, so Vite's own handling is unchanged. No sampling: every visit reports (the spec's "Cost").
   - `reportError(error, kind)`: for the error boundary, the map (ticket 04) and the errors the code catches itself (ticket 07). A no-op until started.
   - An error's `name` that is not a plain word (letters, `_` and `$`, at most 40; within 02's pattern) is sent as `Error`, so a note never fails the Worker's shape for its name.
   - Each failure: dropped if `isForeignError`; else scrubbed with `src/shared/utils/error-scrub.ts` and `error-stack.ts`; deduped by kind, name and message (count up, at most 10 different a visit); queued with the device class (pixel ratio, `(pointer: coarse)`, `navigator.deviceMemory` bucket, `(display-mode: standalone)`), the build, the page and the seconds since the page opened.
   - Sending: the spec's rules (5 s after the first, and on `visibilitychange` hidden and `pagehide`; at most 3 sends; `sendBeacon` with a string to the same origin's `/api/errors`, else `fetch` with `keepalive`; no retries; nothing stored).
   - Packing: a batch takes notes, at most 5, while its JSON stays under 8,000 bytes as UTF-8 (`TextEncoder`); the rest wait for the next send. A note too big on its own has its stack cut, then its message, until it fits. Why packing and not a 16 KB cap: the spec's "Packs".
   - Imports `errorReportBatchSchema`'s types with `import type` only: no Zod at run time here. No user-agent parsing on the phone.
   - It must never throw, and never report its own failure (a guard against a loop).
3. **The error boundary,** `src/shared/ui/error-boundary.tsx`: `componentDidCatch` also calls `reportError(error, 'boundary')`. The console line and `onCatch` stay as they are.
4. **The two launch pages:** `src/app/public-map/start-error-reports.ts` and `src/app/studio/start-error-reports.ts`, one line each (`startErrorReports('public-map')`, `startErrorReports('studio')`), are the **first import** of their page's `main.tsx`, a side-effect import above `react`'s, so the listeners are on before any other module of the page runs (ES modules run in import order). Check that `import-x/order` leaves it first (it ignores side-effect imports by default) and say so in the PR; if it doesn't, a single-line disable with its reason, as `.claude/CLAUDE.md` allows. Not the contributor page (off in production for launch, the owner, 2026-12-22) and not its APK build: ticket 06.
5. **The weight,** as the owner answered (A): a manual chunk `error-reports` in `vite.config.ts`, above `shared` in the groups and kept out of `shared`'s test, with a check in `scripts/checks/build/` that it is named, loaded by the public page with its first script, holds only the reporter, the scrub, the channel and (from 04) the graphics family and the map's failure watching, and is under 2 kB gzipped (the shape of `route-cards-weight.mjs`). The PR says the public page's first-load gzipped sizes before and after, from CI's build log.

## Rules

- `src/shared/` imports nothing from `features/` or `app/`.
- The page's location (beyond its hostname, for the channel), its address's query and fragment, and anything from storage never enter a note. A reviewer should be able to check that from this one file and the scrub.
- What it can't catch, said in the module's header and the PR: an entry chunk, or a chunk it imports statically, that fails to load (no module of the page runs, the reporter's included). The watch's live-site checks see a release whose files don't load.
- The browser suites run on `localhost` and `vite preview`: the reporter is off there, so no suite sends a report. `tests/e2e/lib/policy.mjs`'s content policy check still passes.

## Tests

- `tests/unit/error-reports-test.mjs`, with stand-ins for `window`, `navigator.sendBeacon`, `document.visibilityState` and the clock: off in development, on `localhost` and on the old address; listening starts when the module loads, before the page's other modules; a `vite:preloadError` is one `preload` note; dedupe and the count; the 10-note and 3-send caps; batches of at most 5 and under 8,000 bytes, with 5 maximum-size notes in a multi-byte script split across sends and one oversized note cut to fit; a name that is not an identifier sent as `Error`; a hidden page sends; an extension's error is dropped; a coordinate, a UUID and a query string never appear in what was sent; a throwing `sendBeacon` falls back to `fetch`, and a throwing `fetch` is swallowed without reporting itself.
- Storybook: the error boundary's stories still pass (the reporter is off there).

## Acceptance checks

- Light checks here; `npm run check` and the browser suites on CI pass, and the PR says the public page's first-load sizes before and after.
- On the PR's Preview: throw from the console (`setTimeout(() => { throw new Error('error report check 1234.56789') })`), hide the tab, and the request to `/api/errors` carries `<n>` in place of the number and nothing else from the page; it answers 204. The same on the Preview's `/studio/`.
- Before this reaches `main`: the privacy paragraph in the policy (launch-v1 02). Ask the coordinator. The owner answered on 2026-12-22 that it is released before the lift.

## Comments

**2026-12-22, as built.** Where it differs from the steps above, and why (the spec's "The page's side" has it as built):

- **Two chunks, not one** (the coordinator's decision): the scrub alone is about 1.9 kB gzipped. `error-reports` listens, under 2 kB; `error-report-sender` scrubs, dedupes, packs and sends, under 4 kB, fetched when the page is idle or at once if a failure waits.
- **`error-reports` listens as it loads**, before `startErrorReports` is called. The build runs React's, MapLibre's and the shared chunks before the page's own script, so a listener added by the page's first import would come after them.
- **`__PARA_BUILD__` is the `src/` folder's git id**, not the commit's, which would have offered every phone a new version after each publish of the map alone.
