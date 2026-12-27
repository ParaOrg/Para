# 05: The legend and the screen-reader summary

Status: blocked
Type: task
Blocked by: 04, and the owner's design of the legend

## What to build

The extra pieces the stripes need, from the design's Accessibility row. Colour is never the only signal: the mode filter, the RouteCards and the trip cards already name each mode in words and icons. These two pieces cover what the stripes add.

1. **A small legend.** It lists Jeep, Bus, UV Express (cased), E-Jeep (cased) and EDSA Carousel (white dash), each beside its stripe, and "Trains keep their own track: LRT-1, LRT-2, MRT-3" in their pales. It is shown once, when the stripes first appear (z15), and from the layers button (the Map Style card). The design's block is a grey stand-in that says only what the legend holds, so this waits for the owner's look: where it sits, how it shows and goes, and whether "shown once" is kept on the phone.
2. **The map's text summary.** A screen-reader summary of what the resting layers hold on screen, with the modes per road. For example: "EDSA, Cubao to Santolan: bus, EDSA Carousel; MRT-3 runs alongside." With a mode filter on, it lists only that kind's lines. No such summary exists today: the page has only its `<h1 class="sr-only">`. `.claude/CLAUDE.md` asks that anything shown only on the map also be available as text. A picked card or an open trip is announced by name and mode, as today. The fading is visual only.

## Before building

- The owner's Figma for the legend (README, "Owner to design later").
- A decision on where the road names come from. The basemap's tiles name the roads; Para's data names hotspots, not roads. The summary may need to say the stretch by its hotspots ("Cubao to Santolan") rather than the road's name. Ask with the design.
- Both are new client code. Put them in a lazy chunk, loaded with the stripes or on first need, and state the shared-code weight in the PR (README, Risks).

## Files it touches

To be named once the design is in. Likely a public-only component beside the Map Style card (`map/map-style.tsx`) with its story, and a small model function that lists the modes per stretch on screen from the rendered features.

## Acceptance checks

- The legend matches the owner's Figma, has a story with its states, and works with a keyboard.
- A screen reader reads the modes on screen as text, narrowed by the filter.
- `npm run check` passes, and the shared-code weight stays under its budget.

## Tests

- A story for the legend, with its states.
- A unit check on the summary's words from a fixed set of features.
- `commuter-test`: the summary is in the page's text at z16 over a known road, and narrows when a kind is picked.
