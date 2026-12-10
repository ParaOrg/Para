# 06: The headless suite

Status: done
Type: task
Blocked by: 02, 03, 04

`tests/e2e/`: what is left is reloading on a ride's screen (the ride stays open), the phone's or browser's Back from it (History again), and retrying from the ride's own Status row (Tap retry upload).

`tests/e2e/upload-test.mjs` already covers the rest: it opens a ride from History, retries an upload from the History card, closes the ride with Close and with Escape, and runs Delete this record (`openRide`, `retryButton`, `deleteRecord`). Narrowed by /tidy on 2026-11-28.

2026-12-10: done in `tests/e2e/upload-test.mjs`, block "a ride's own screen". A reload on `#ride/<id>` stays on the ride, Back returns to `#history`, and Tap retry upload on the ride's Status row sends it. A page load sends a ride with no upload mark again, so the check sets the refusal once more before it reloads. 59 of 59 pass.
