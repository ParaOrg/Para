# 04: The map's own failures

Status: ready-for-agent
Type: task
Who: Opus
Blocked by: 03 (its 2 kB chunk holds this ticket's bytes too: the owner, 2026-12-22)
Launch: needed (the blank map is the case the plan exists for). Reaches `main` with 03 or after it

## What to build

A blank map throws nothing a window listener hears, which is how the trackpad bug went unseen. This reports the map's own failures through ticket 03's `reportError`, from the map view, the one MapLibre owner (`src/features/routes/map/map-view.tsx`), on the public map and the studio alike. Read `../spec.md` ("The page's side") first.

The map view already has the places these failures surface: the `catch` around making the map, `watchMapErrors`'s `onFailure` (`map-errors.ts`), and the load state (`map-load-state.ts`). The studio's `diagnostics` prop (`map-diagnostics.tsx`, studio only) watches the same events for the editor's screen; leave it as it is, and don't route reports through it, since the public page never carries it.

1. **The kinds,** each one note per visit at most:
   - `webgl-none`: MapLibre could not make the map (no WebGL, or it threw while making it: `map-view.tsx`'s `catch` around making the map).
   - `map-style`: the style failed and the opening's fallback didn't take it on (`watchMapErrors`'s `onFailure`, `map-errors.ts`).
   - `webgl-lost`: `webglcontextlost` with no `webglcontextrestored` within 10 seconds. Restored in time, nothing is sent: MapLibre recovers, and the layers redraw (`layer-switch.ts`, `use-saved-hotspots-layers.ts`).
   - `map-timeout`: the load state turns `failed` by time with nothing drawn (`map-load-state.ts`). Never `offline`, and never `drawn-slow`: those are the phone's signal, not a bug.
   - A tile, glyph or sprite that didn't arrive stays a console line (`map-errors.ts`, after the style): not reported.
2. **The note's text** is fixed by the code, never the error's: for example name `MapTimeout`, message `nothing drawn after the load clock`. For `map-style` and `webgl-none`, MapLibre's message goes through the scrub like any other: it can hold the style's address (`tiles.para.ph/styles/…`), whose path the scrub keeps only as its origin.
3. **The graphics family,** `gpu-family.ts`: a pure function from a renderer string to the spec's families (`Adreno`, `Mali`, `PowerVR`, `Intel`, `AMD`, `NVIDIA`, `Apple`, `SwiftShader`, `other`, `unknown`). The renderer is read from the map's own canvas, once, only when a map note is sent, with `WEBGL_debug_renderer_info` where the browser offers it. The full string never leaves the function. `diagnose.ts` (the studio's) stays as it is. Where it lives follows the owner's answer to question 1. For A (a chunk of its own): `src/shared/utils/gpu-family.ts`, and the watching itself in `src/shared/lib/map-failure-reports.ts`, a function that takes the map's `on`/`off` and canvas through a small interface of its own (no MapLibre import) and returns its cleanup; both ride in the `error-reports` chunk, so `map-view.tsx` adds one call to `shared`. For B: both in `src/features/routes/map/`.
4. **The device's zoom.** The blank map after a browser zoom change on the owner's laptop is the case to catch: add the page's `devicePixelRatio` at the moment of the failure, bucketed like the device class, to `webgl-lost` and `map-timeout` notes only if it differs from the one at opening (`zoomed: true`). 02's schema has it, optional.

## Rules

- `features/routes/map/` imports from `@/shared/lib/error-reports` (and, for A, `@/shared/lib/map-failure-reports`) only what it calls.
- No new listener on the map that keeps running after the map is removed: every `on` has its `off` in the same cleanup.
- Nothing about the camera, the route, the direction or a place goes in a note, not even in the message.

## Tests

- `tests/unit/gpu-family-test.mjs`: real renderer strings from budget phones (Adreno 610, Mali-G52, PowerVR GE8320), laptops (Intel UHD, AMD Radeon Vega 8, the Ryzen's integrated graphics), Apple, ANGLE's wrapped forms, SwiftShader and garbage.
- `tests/unit/map-failure-reports-test.mjs`: with a stand-in map that emits events and a stand-in clock: lost then restored in 5 s sends nothing; lost and not restored sends one `webgl-lost`; a second loss in the same visit sends nothing more; the timeout sends one `map-timeout`; `offline` sends nothing.
- The cheap-phone and map suites (`tests/e2e/`) still pass on CI: the reporter is off on `localhost`.

## Acceptance checks

- Light checks here; `npm run check` on CI passes; the sizes stay inside the owner's answer of 2026-12-22: the `error-reports` chunk under its 2 kB cap, and `shared` gaining under 0.1 kB for the one call. Say the numbers in the PR.
- On the PR's Preview, in Chrome's console: `document.querySelector('canvas.maplibregl-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()` (the canvas hands back the map's own context), wait 10 s, hide the tab: one `webgl-lost` note is sent. Run the same with `.restoreContext()` 2 s later: nothing is sent.

## Comments

**2026-12-22, from 03.** The reporter was built as two chunks. The watching goes in `error-reports` (its cap holds this ticket's bytes too), and the graphics family can go in `error-report-sender`, which makes every note (`error-report-device.ts` sends `gpu: 'unknown'` today): the renderer's string then waits in memory beside the raw failure. Each new file is added to its chunk's list in `scripts/checks/build/error-reports-weight.mjs`, and one in `error-reports` to `ERROR_REPORTS` in `vite.config.ts` too.
