# Motion 15: the "you are here" dot glides to each new spot

The website's values, for the Android app to copy. The owner approved pick 15 on 2027-01-01 (the Research board, "Motion 15").

| What | Value | Where on the website |
| --- | --- | --- |
| How long it takes to a new fix | 400 ms, the same as the camera that follows it | `FOLLOW_MS` in `src/features/locator/locator-rules.ts` |
| The easing | `cubic-bezier(0.25, 0.1, 0.25, 1)`, the same as the camera's | `cameraEase` in `src/features/locator/glide-dot.ts` |
| The farthest it glides | 200 m from where the dot stands; farther, it jumps | `GLIDE_MAX_M` in the same file |
| A fix while it still glides | The glide stops, and a new 400 ms one starts from where the dot is | `glideDot` in the same file |
| The first fix | No glide: the dot is simply there | the same |
| Less motion asked for | No glide: the dot is at each new spot at once | the same |

- **Start both in the same frame,** with the same time and easing, or the two come apart again. On the website the dot now stays within a pixel of its place on the screen while the camera follows; before, a walk's fix 11 m on took it 27 px off.
- **Only the dot's place glides.** Its faces, beam, ring and breathing are as they were.
- **On the contributor page,** the clear spot in the paused frost still goes to each new fix at once, so while paused and moving it leads the dot for those 400 ms. On a walk the dot stays inside it; a longer step can put it in the blur for a moment.
- **A known gap:** in the compass view each turn of the phone starts the camera's 400 ms again, so the camera can arrive a little after the dot.
- **Only the phone's own dot glides,** on the commuter's map, the studio's and the contributor's. Its place still never leaves the phone for this (ADR 0004).

A walk with a fix each second, the camera following, before on the left and after on the right (the map's tiles are the tests' stand-ins):

![Before, the dot jumps ahead and slides back at each fix; after, it stays in its place as the map moves](15-before-after.gif)
