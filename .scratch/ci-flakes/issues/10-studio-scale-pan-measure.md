# studio-scale-test: the pan check counted only tasks of 50 ms or more

Status: resolved
Type: task
Priority: medium

## What happened

On 2026-12-26, in the merge queue, "panning and zooming across 500 drawn uploads" failed on #1688,
which changes none of the code it measures: 1265 ms with the uploads, 116 ms without, over a limit of
2 × 116 + 1000 = 1232 ms (merge_group 51908713638, job 160488828342). The same commit passed on
its next queue run.

Over 26 runs of about the same code, the figure with the uploads went from 513 to 2112 ms, and the
one without from 112 to 1612 ms.

## Why

Both figures were long tasks, which the browser reports only from 50 ms up, and then whole. A pan is
20 steps of about that length. The likely reading of the spread: on a fast runner the bare map's steps
fall just under 50 ms and count for nothing, while the steps with the uploads fall just over and count
in full. The comparison then says more about the runner than about the uploads.

It also missed what it was there for. With four extra 35 ms tasks on every map move, it still passed:
2844 ms against a limit of 5422 ms.

## Fix

- `busyReader` in `tests/e2e/lib/profile.mjs` reads all the time the page's main thread has been
  busy, in tasks of every length (the browser's own `TaskDuration`).
- The pan with the uploads must stay under twice the bare map's. The extra second is gone.
- One pan runs first and isn't counted, so loading isn't charged to the uploads.

Measured locally: 2141 ms with the uploads and 1789 ms without. With the same extra tasks: 6056 ms
and 2032 ms, and the check fails.
