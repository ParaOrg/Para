# 01: The drawing screen

Status: resolved (2026-12-25, #1677)

Frames: 1a `5448:3118`, 1b `5448:3365`, 1c `5448:3641`, 1e `5448:7252`, 1f `5448:7511`, tools table 1g `5448:8819`. Decisions 1 to 4 of `../spec.md`.

## What changes

- **Tool strip** under the top bar, centred over the map: Undo, Redo | Move, Snap, Draw | Done. No Attach yet: it isn't built. A tool's tooltip carries its key.
- **Hint** under the strip for the picked tool, and for the first click on an empty map (1f).
- **Points list** in the panel: A, 2, 3 … B, each with its street or place and how far along it is. Pointing at a row or picking it lights its point, and the other way round. Rows are buttons, usable by keyboard.
  - A and B are the route's ends. They keep everything the Origin and Destination boxes do: choosing a place, making a new one, the lock on a return trip, the babaan guide.
  - A long route has many points. The list scrolls inside itself and stays quick at 300 points.
- **Reverse** turns the line round and swaps A and B, as one step Undo takes back. Not offered where the ends are locked.
- **How the line runs**: a bar and two rows, Follows the streets and Drawn by hand, in km and percent. **Show on route** marks the hand-drawn stretches, by pattern as well as colour.
- **Point card** on the point itself (1b): Point 5 of 7, its street, how far along, a two-way switch for the stretch on each side, Delete this point. It never covers its own point, and stays on screen.
- **Several points** (1c): a card at the top right with their count, one switch for the stretches between them, Delete, Clear the selection.
- **Leaving with changes** (1e): Para's own dialog, not the browser's: Keep drawing, Discard, Save as draft.
- **Empty map** (1f): the panel offers the starts the + menu has. Publish and Save as draft wait for two points.
- **Colours**: decisions 1 and 2, as tokens.

**Done** drops the selection and picks Move, so a stray click adds no point, and puts focus on the panel's next thing to do. It saves nothing. Ctrl/⌘+Enter is its key.

## What stays

A hotspot's outline, an ikot (which has no ends), extending, following a saved line, starts from OSM and old Para, starts from an upload, the drawing kept through a reload, every key, and the phone's way of drawing with a finger. On a phone the form still covers the map at Done.

## Not in this ticket

Add a point by searching, Attach, the route check strip, the warm map. The frames show the first two; leave them out rather than showing a control that does nothing.

## Done when

`npm run check` passes, the studio's browser suites it reaches pass, stories cover the new parts, and screenshots at 1512 × 960 match the frames.
