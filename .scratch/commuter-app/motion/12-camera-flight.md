# Motion 12: a flight to a far place has a time limit

The website's values, for the Android app to copy. The owner approved pick 12 on 2027-01-01 (the Research board, "Motion 12").

| What | Value | Where on the website |
| --- | --- | --- |
| The longest a flight takes | 2000 ms | `--transition-duration-flight` in `src/design-system/foundation/tokens.css` |
| A flight that would take 2000 ms or less | Unchanged: MapLibre's own time | `src/features/routes/map/flight.ts` |
| The path | Unchanged: out and in again, MapLibre's curve 1.42 at speed 1.2 | the same |
| The easing | Unchanged: MapLibre's default, `cubic-bezier(0.25, 0.1, 0.25, 1)` | MapLibre |
| Less motion asked for | Unchanged: the camera is there at once, with no flight | MapLibre |
| A finger on the map | Unchanged: it stops the flight at once | MapLibre |

- **The flights it covers:** a place, an area or a street picked in search, a hintuan picked on a card or a timeline, and the same in the studio, its Edit on a hintuan too. Overview (0.7 s) and "Where am I" (0.8 s, then 0.4 s) are not flights and stay as they are.
- **How long a flight would take** has to be worked out first. MapLibre GL JS's `maxDuration` jumps, with no flight, when a trip would take longer. `flightMs` is its formula; if the app's map takes a duration in milliseconds, the app needs the same formula to tell a near place from a far one.

Street to street at zoom 16 on a 390 × 844 screen, timed in Chromium:

| Distance | Before | After |
| --- | --- | --- |
| 0.3 km | 0.36 s | 0.36 s |
| 1 km | 1.07 s | 1.07 s |
| 2 km | 1.7 s | 1.7 s |
| 4 km | 2.5 s | 2.0 s |
| 11 km | 3.7 s | 2.0 s |
| 28 km | 4.8 s | 2.0 s |

A search for Alabang Town Center from North Avenue, 26 km away, before on the left and after on the right (the map's tiles are the tests' stand-ins):

![Before, the camera takes 4.6 seconds to arrive; after, 2 seconds](12-before-after.gif)
