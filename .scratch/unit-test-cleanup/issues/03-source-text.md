# 03: Stop testing source text

Status: claimed (in review: see the pull request from `claude/unit-tests-03-source-text`)
Type: task
Blocked by: 02 (it shares `framing-test.mjs`). The paused #1517 and #1531 touch `resting-map-test.mjs` and `map-sources-test.mjs`; they rebase later

Read `../spec.md` first; its rules apply.

## Why

Some tests open a source file as text and match a regex on it, for example that `map-view.tsx` contains `stopClock = loadClock(map, !!openOn, LOAD_TIMEOUT_MS, () => {`. Renaming a variable fails the test though nothing broke, and code that contains the line but never reaches it passes.

## Look at these

| File | What it matches | Likely answer |
| --- | --- | --- |
| `framing-test.mjs` | `map-view.tsx`, `use-saved-routes.ts` | The rules are tested directly in the same file. Check that a browser suite sees the wiring, then remove the regexes. |
| `map-errors-test.mjs`, last test | Five files: who shows the diagnostics | Same. |
| `map-sources-test.mjs`, the `loadOnce` test | The exact text of two effects | Keep the test of `loadOnce`; remove the regex loop. |
| `tiles-asked-test.mjs`, the two wiring tests | `map-view.tsx`, `workshop.tsx`, `pwa.ts` | Look for the offline suites (`pwa-test`) covering it. |
| `retrying-lazy-test.mjs`, last test | Two files use `retryingLazy` | A lint rule fits better. It is there already (`no-restricted-syntax`, no plain `lazy`), so only the `retryingImport` half stays. |
| `early-start-test.mjs`, first test | `prewarm()` at the top of `map-view.tsx` | Keep unless a browser suite proves the worker starts early. |
| `resting-map-test.mjs` | A constant read by regex | Exporting `OUTLINE` from `saved-hotspots-layers.ts` would do. This one-word `src/` change is allowed, if the build's weight check still passes. |
| `loading-screen-test.mjs` | `index.html` and `map-loader.css`, rule by rule | Keep what must hold before any script runs. Remove what `phone-test` already sees in the browser. |
| `report-database-tls-test.mjs`, first test | The Worker's source | Keep. It guards an unencrypted connection. |
| `map-style-test.mjs`, `maplibre-worker-test.mjs`, `error-reports-test.mjs`, `error-text-test.mjs` | One match each | Decide case by case. |

Added on the way, copies of old code that ticket 02 did not list:

| File | What it holds | Answer |
| --- | --- | --- |
| `dot-gaze-test.mjs` | `before`, the public map's subjects as they were once built | Written-out keys and places. |
| `layer-switch-test.mjs` | `before`, a box's flags as an effect once set them | A table of marks and flags. |

"Covered by a browser suite" means you found the suite and the check, and wrote both names in the pull request. If no suite covers it, keep the regex and list it in the pull request as a gap. Don't write new browser tests here.

## Leave these alone

Here the text is the thing being tested, or nothing else can check it:

- **CI and workflows:** `actions-pinned`, `ci-summary-jobs`, `merge-queue`, `queue-narrows-pull-request`, `workflow-concurrency`, `node-modules-cache`, `publish-workflow`, `side-by-side`, `error-run`, `watch-failed-run`, `app-sign-dry-run`. A broken workflow stops CI for everyone.
- **Two copies that must agree:** `map-colours`, `motion`, `route-icons-sprite`, `map-file-constants`, `cache-names`, `site-retiring-contribute-worker`, `contribute-css-sources`, `tiles-drawn-signature`.
- **Database migrations against constants:** `draft-discard`, `recording-limits`, `vehicle-name`.
- **The Java side:** `native-contract`, `native-figures`, `ride-summary`. The Android app is shelved, not deleted.

## Done when

- [x] Each file in the first table has a decision and its reason in the pull request.
- [x] The regexes that stay outside the second list carry a one-line comment saying why nothing else can check it. `resting-map-test.mjs` waits for #1517 and #1531, which add tests to the same lines (ticket 06).
