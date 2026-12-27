# 01: Make the slow tests fast

Status: claimed (in review: pull request #1635)
Type: task
Blocked by: nothing

Read `../spec.md` first; its rules apply.

## Why

`map-data-test.mjs` takes 92 s of test time on its own. One file runs in one process, so the unit step (126 s) cannot get much shorter until this file does.

It is slow because it runs `checkMapData` over the whole committed map many times. The publish workflow already runs that check on the real files after every publish, the older indexes included (`.github/workflows/publish-map.yml`, "Check the map data" and "Check the older indexes").

## What to do

### `map-data-test.mjs`

The file already builds small made-up maps: `good()`, `withPass()`, `newest()`, `uncut()`. Use those wherever the test is about a rule, and keep one test over the real map.

| Test (start of its title) | CI time | Change |
| --- | --- | --- |
| `T: a copy of public/data written as the next publish writes it…` | 36.4 s | Write a small made-up map of two or three lines to a temporary folder with `lineFileText`, read it back with `readPublished`, then check fresh, tampered and stale keys on it. |
| `T: the committed map gives no warning of its line files' stretches` | 20.1 s | Read `index.v6.json` only, and join it with `the committed map has no problem` so the map is read and checked once. |
| `step 13: a line file without stretches is checked as before` | 12.9 s | Keep the `good()` half. Drop the half over the committed map. |
| `a row linked beside its line with no beside stretch…` | 7.9 s | Build it with `uncut()`. First check whether `a row linked 5.2 m from its published line…` already covers it. |
| `a beside stretch in a line file that is not its line between its metres…` | 7.8 s | Build it on a small made-up map with one beside stretch, moved 50 m. |
| `the committed map has no problem` | 6.6 s | Keep. This is the one test over the real map. |

The joined test must still fail when `PASS_RULE` is bumped without rewriting the line files. Bump it by hand to see that, then put it back. Keep the message that says how to fix it.

### `snap-preview-reuse-test.mjs` (12.5 s)

It waits on real timers (`nextTurn` sleeps 1,050 ms). Use `mock.timers` from `node:test`, as `framing-test.mjs` does. If the code under test mixes timers with promises in a way the mock can't follow, say so in the pull request and leave the file alone.

### `basemap-cache-test.mjs` (12.2 s)

`the tiles are trimmed to the public map's 1,000…` puts 1,050 tiles through one by one. Fill the stand-in store with 1,000 entries directly, then put a few through the cache. The limit of 1,000 must still be what the test asserts.

## Done when

- [ ] `map-data-test.mjs` takes under 15 s of test time in CI.
- [ ] The unit step's time, before and after, is in the pull request. The aim is under 60 s; report what it really is.
- [ ] Each removed or shrunk case is proven as `../spec.md`, rule 3 asks.
- [ ] No timing threshold was raised, and no test was skipped.

## Comments

2026-12-22: Built in #1635. On one PC, `map-data` went from 89 s to 5.5 s, `snap-preview-reuse` from 16 s to 0.3 s, and `basemap-cache` from 17 s to 1.4 s. The unit step did not reach 60 s: it took 101 and 107 s in CI, on runners where it took 179 to 189 s before. Compare runs by their formatting time, since the runners differ.

The slowest tests left are in `pass-stretches` (18 s), `store-search-worker` (14 s), `store-search` (12 s), `pass-index` (12 s) and `landmark-search` (7 s). 02 has `pass-stretches`, `pass-index` and `landmark-search`; 06 has the two `store-search` files.
