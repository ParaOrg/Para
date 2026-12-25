# 02: Contributors, the list and one recording

Status: built on the branch `worktree-agent-af28893a78903d9df`, 2026-12-24, and reviewed; waits for its pull request
Blocked by: 01 (it reuses the drawing screen's panel parts)

File `MGPQFPjemLbzjNqAI5Ny4D`, page `5438:8077`. Frames: 6a `5455:8343`, 6b `5455:8547` and `5457:8661`, 6g `5460:9372` and `5460:9652`, 6h `5460:9738`, `5460:9859`, `5460:10006`. Decisions 7 and 9 of `../spec.md`. Each frame's caption says what is there today and what is new.

## No migration

The database already allows all of it. Editors may read `contribution_use` (policy "editors read uses") and every column of `contribution`, `fare_php` included. The studio only never asked.

## What changes

- **Waiting, Used, All**, each with its count, opening on Waiting. Used means the recording has a row in `contribution_use`. The counts are of the chosen period and ride filter, so they always match the rows. A recording never used whose contributor withdrew their consent waits for nothing: it is under All alone, with its pill.
- **A ride filter** beside the period, and Hidden as today.
- **A row**: the two ends, the ride, distance and time, when, the phone's six characters, and Used when it is. Pointing at a row or focusing it makes its line strong on the map.
- **On the map**: a small card that shows or hides hintos, flagged stops and Para's own routes.
- **One recording**: time, distance and stops flagged as three numbers, the Lakad and Sakay bar, the contributor's note, then one list by time of flagged stops and hintos with the place each is near. The fare stands beside the ride when there is one.
- **The line**: walking dotted, riding solid, as on the phone.
- **Two or more rides**: each keeps its own Use button, and pointing at it lights it on the map, as today.
- **Cut at 6 hours**: said in the panel when a recording is exactly as long as the database allows. It is worded as "may", because nothing else says so.
- **The menu** holds Hide, Block phone and Delete. Each asks its own question, one at a time, with the frames' words. Compare is not in it yet (step 7).
- **States**: grey rows while reading, plain words and Try again on an error with nothing read before; with something read, it stays, under a small Try again. There is also a button for the last 90 days when the period is empty. Empty because of a filter says so and offers to clear it.
- **No name**: the contributor's name leaves the studio's screens, and so does the read that fetched it, if nothing else uses it.

## What stays

- A recording whose contributor withdrew their consent shows no line and starts no drawing. It leaves the map the moment any read says so, even when the list cannot be read again.
- The check with the database before a drawing starts, the 500 limit and what it says, Unblock, Show again, and Draw a hintuan here on a hinto made while riding.
- The list stays the map's text for anyone not looking at it.

## Done when

`npm run check` passes, with unit checks for Waiting and Used, the counts under a filter, the 6 hour sign, and a withdrawn recording. `studio-contributors-test.mjs` and `contributions-preview-test.mjs` pass. Stories cover every state. Screenshots at 1512 × 960 are set beside the frames.
