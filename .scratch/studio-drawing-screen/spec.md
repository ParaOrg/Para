# The studio's drawing screen and its reviews

Status: ready-for-agent

The owner approved the drafts and the recommended answers on 2026-12-24. Design: Para-Po, page "Proposal: Studio, Felt + Komoot layout" (`5438:8077`), file `MGPQFPjemLbzjNqAI5Ny4D`. Every frame's caption says what is there today and what is new. The frames are drawn on the warm map; the map's own colours are step 5, not step 1.

## Decisions

1. The line being drawn is **blue** (`color/blue/9`), with a white casing and small direction arrows. This replaces the violet of 2026-11-04. Buttons and selected rows stay violet.
2. The end is **orange** (`color/orange/10`) in the studio, with the letter B. The start is green, with the letter A.
3. The **points list** replaces the Origin and Destination boxes: A is the origin, B the destination. Via and Transportation mode stay.
4. **Done** stands in the tool strip; only the panel saves or publishes.
5. The warm map comes to the studio first.
6. No Pending mark: only Draft and Another editor.
7. The Contributors list says which recordings were used, and opens on Waiting.
8. Flagged stops and hintos follow a line into the drawing to look at, never saved with the route.
9. Editors see the fare a contributor paid, with the phone's six characters and no name.

## Steps

Each step is usable alone, and is tried on `staging` before the next one starts.

| Step | What | Frames | Ticket |
| --- | --- | --- | --- |
| 1 | The drawing screen | 1a, 1b, 1c, 1e, 1f, 1g | `issues/01-drawing-screen.md` |
| 2 | The route check strip | 1d | when it starts |
| 3 | Contributors: the list, one recording, the strip, taking a part. **Comes before step 2** (the owner, 2026-12-24) | 6a to 6e, 6g, 6h | `issues/02-contributors-list.md`, `issues/03-contributors-strip.md`, `issues/04-start-from-recording.md` |
| 4 | Route details, the list's states, the phone view | 3a to 3e, 4a to 4f | when it starts |
| 5 | The warm map, in the studio. Built beside step 3 (the owner, 2026-12-24) | 5b, 5c | `issues/05-warm-map.md` |
| 6 | Attach a terminal | 2a to 2c | `../attach/spec.md` |
| 7 | Compare a recording with a route | 6f | after "the same streets" has a measure |

What a route saves, its drafts, publishing and the database stay as they are through steps 1 to 5. A step that finds it needs a migration stops and asks.
