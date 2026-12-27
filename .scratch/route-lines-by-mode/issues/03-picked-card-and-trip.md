# 03: A picked card fades the rest, an open trip hides it

Status: blocked
Type: task
Blocked by: 02

## What to build

On a coloured map the picked route has to win (the design's z16 "Picked card and open trip" column). On the public map:

- **A picked card.** While the lit routes wear a card's colour and no trip is open, every resting layer is drawn at 25%. That covers a RouteCard picked in a list or a hotspot's card, and a list's only card (README question 4). The resting layers are the violet road line, the trains' pales, and the stripes with their casings and the Carousel's dash. The lit layers draw the card's routes on top as today.
- **An open trip.** Every resting layer is hidden. Only the trip's lit line shows, in its colour, as today.
- **Otherwise** (no card picked, or a list of several in the blue), everything is at 100%, as after ticket 02.

The trains' and the ferry's lines are included, as "everything else" (README question 3).

How:

1. **A pure rule.** `restingOpacity({ isTripOpen, isCardWorn }): 1 | 0.25 | 0`, in the public-only module from ticket 02 or a small file beside it, unit-tested.
2. **Layer-wide opacity.** Set `line-layer-opacity` on each resting layer with `setPaintProperty`. It is a layer-wide value, not data-driven, so MapLibre lays nothing out again. A tap must never cost a re-layout (`lighting.ts`, the measured 1.5 s stall). Set it at once (`line-layer-opacity-transition` 0 ms), so the fade lands in the same frame as the lit colour (`useLitLineColour`, `layer-switch.ts`).
3. **The inputs.** Use what `useCardStack` (`map/use-card-stack.ts`) already returns: `tripLivery` (a trip is open) and `litLivery` (what is lit wears a card's colour). Pass them through the call the page already makes (`useFacingRoutes` in `resting-map.ts`, or the public-only hook from 02). `public-map-app.tsx` is one line under its baseline. `use-card-stack.ts` is shared with the studio, so it doesn't set anything itself.
4. **The comment.** Rewrite `lighting.ts`'s "nothing fades (the owner's call)" paragraph. On the public map the resting layers now fade behind a picked card and hide behind an open trip (the owner's call, 2026-12-15). The lit layers stay a switch.

## Files it touches

- `src/features/routes/map/mode-stripes.ts` (from 02) or a new `resting-fade.ts` beside it
- `src/features/routes/map/resting-map.ts`
- `src/app/public-map/public-map-app.tsx`, only to pass what `useCardStack` returns, within its baseline
- `src/features/routes/map/lighting.ts` (the comment only)
- `tests/unit/resting-fade-test.mjs` (new, or in `resting-map-test.mjs`), `tests/e2e/commuter-test.mjs`

## Acceptance checks

- Pick a RouteCard in a list: every other line on the map, stripes and trains alike, drops to 25%. The card's routes draw lit on top.
- Open a trip: everything but the trip's lit line is hidden. Close it: the map is back as it was, at 100%.
- A list of several cards with none picked keeps everything at 100%, lit in the blue.
- Picking and unpicking a card lays out no tiles again. A source layout would show in the phone-speed run as a long task on the tap.
- The studio is unchanged.
- `npm run check` passes, and the shared-code weight is in the PR.

## Tests

- `resting-fade-test`: the rule's three answers, and a trip winning over a picked card.
- `commuter-test`:
  - after a card pick, `getPaintProperty(<each resting layer>, 'line-layer-opacity')` is 0.25;
  - after opening its trip it is 0;
  - after ✕ it is 1;
  - a list of several with none picked stays at 1.
- `phone-test`: its tap timings stay within their bounds.
- Screenshots at z16 over Cubao for the owner: a picked jeep card and its open trip.
