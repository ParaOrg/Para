# 03: Contributors, from start to end and taking a part

Status: built on the branch `worktree-agent-af28893a78903d9df`, 2026-12-25; waits for its review and its pull request
Blocked by: 02

File `MGPQFPjemLbzjNqAI5Ny4D`, page `5438:8077`. Frames: 6c `5457:8892`, 6d `5459:8983`.

## What changes

- **The strip** along the bottom of an opened recording: walking and riding, flagged stops, hintos and lost signal, from start to end. Pointing at a place in it lights the same place on the map and opens its card, and the other way round.
- **Draw a hintuan here** on a flagged stop made while riding, as a hinto has today. The start goes through the same check with the database.
- **Take a part**: two handles, on the line and on the strip, and two fields in km for the keyboard. Arrow keys move an end 50 m. The shortest part stays 200 m. The length, flagged stops and hintos in the part are counted as an end moves.
- A part is of one ride. Walking is never in it.

The strip is built so that step 2's route check can stand on it: it takes marks and stretches along a line and knows nothing about recordings.

## Done when

`npm run check` passes, with unit checks for the counts in a part and both limits. The handles work by mouse, touch and keyboard in a browser suite. Stories and screenshots as in 02.
