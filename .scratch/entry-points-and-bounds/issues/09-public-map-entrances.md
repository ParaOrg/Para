# 09: Public map: the entrances

Status: needs-info
Type: task
Blocked by: 04; the owner's design (spec, section f, 1 and 2)

Read `../spec.md` and ADR 0021 first.

## What to build

The icon layer and when it shows, as the spec's section e has it.

## Files

New `map/entry-point-layer.ts`, `map/entry-point-zoom.ts`, `map/use-entry-points-shown.ts`, `app/public-map/use-street-detail.ts`; `vite.config.ts`; one line of `public-map-app.tsx`, which is at its length cap: `useStreetDetail` takes the place of `useFootbridges` and calls both.

## Acceptance checks

- Section e's table holds; a basemap switch keeps the icons; the budgets hold.
- Tests: unit on the filter; `commuter-test`.
