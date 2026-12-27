# 07: A line exactly through a box's corner is cut one way only

Status: needs-triage
Type: task
Blocked by: nothing

Not a test clean-up: a small fault in `src/features/routes/geo/right-of-line.ts` that the review of #1656 found.

## What happens

A line that starts or ends in a box is carried on straight until it is out. When the carried-on line leaves exactly through a corner of the box, rounding can miss the crossing on both of the corner's edges. `rightOfLine` then returns null, so the box has no babaan side one way, though the same line walked the other way is cut.

```js
const ring = [[0, 0.2], [2, 0.2], [2, 0], [0, 0]];
const line = [[1, 0.1], [1, 0.1], [1.5, 0.15000000000000002], [5, 0.036]];
// the first is null, the second a half of the box
rightOfLine(ring, line);
rightOfLine(ring, [...line].reverse());
```

The made-up lines of `babaan-side-test.mjs` show it with seeds 3 and 4. Its own seed does not.

## How likely

Very unlikely on a real road: the line has to point at a corner to the last digit. The whole committed map has none.

## Done when

- [ ] The example above gives two halves that make the box, and is a row of `babaan-side-test.mjs`.
- [ ] The committed map's babaan sides are unchanged.
