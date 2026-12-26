# 03: Drawing a route

Status: resolved

Figma: screens D1 to D12 of page `2:211` of `uycUbCF0hKb8ORnzUCIZlm`, with their states. The panel is the floating one, which the owner chose over the fixed side panel.

How a line is snapped, routed, cut, joined and stored is as it was, and so are Undo and Redo, the router's 10 second wait, the kept drawing's format and what a save receives.

## What changes

- **A panel over the map** (`panels/drawing-step.tsx`): the line's points as a list from A to B, each named by its street and how far along it is, the line in numbers, and Next: details. It closes to a tab on a computer and rides as a sheet at a phone's foot. The route's details, and its saves, are the next step in the same form, as they were; Back to the line returns.
- **The strip** holds Undo, Redo, Move, Snap, Draw and Done, with one line under it that says what the next click does, or the one thing that matters more (`drawing/strip-note.tsx` has the order).
- **Points on the map carry their numbers**, the same as in the list. Pointing at one lights the other. One selected has a card beside it, with how the stretches on both sides run.
- **Several points** are picked by Ctrl, ⌘ or Shift, by a box, and by touch: hold one, then tap more. Their card straightens, snaps or deletes them together.
- **How the line runs**: how much follows the streets and how much is drawn by hand, marked on the line itself unless it is hidden.
- **The distance beside the cursor**: how long the line is with the next click. It is written straight to its element, so a move of the mouse draws neither the panel nor the map's layers again.
- **Close the ikot** at the first point once the line ends near it. It does what a click by the first point's badge does.
- **A return trip** shows how far each of its ends is from the other way's, on the map and in the panel.
- **Extend** picks the part to keep by its two buttons at the spot chosen.
- **Follow this line** beside a point placed on a saved line, for a mouse and a finger. It adds the points a second click along that line added.
- **What the router left straight** is counted in the panel, and one Try again asks for all of it. A stretch on its way is dotted blue. Slow after a second, and no internet, are said on the strip.
- **A drawing brought back** says so, with how long ago it was last changed, until its points are changed. The tool in hand comes back too.

## Choices Figma does not settle

- **An editor signed in has the panel at every width.** Signed out, the strip keeps its own close button and Done, which asks to sign in.
- **A hotspot's form** (step 6) stands in the same place, folds with the same tab and has the same strip. One hook says where either stands (`panels/use-draw-panels.ts`), and one stylesheet makes room for it (`studio-drawing.css`).
- **B stays a question** ("Where does it end?") until the line's last point stands at a place it can end.
- **After Next and Back to the line, Move is picked**, so that a stray click adds nothing.
- **An ikot's points are all numbered**, with no A and no B.
- **Near its start** is within a fifth of the line's length.
- **A stretch the router refused can be asked for again**, not only one it never answered.
- **When it was last changed, and the tool, are kept under a key of their own** (`drawing/draft-about.ts`): a drawing kept by an older build opens as before, and only says that it is back.
- **Leaving keeps Save as draft** beside Figma's Keep drawing and Discard.
- **Drawn by hand keeps its darker orange**, which its dots need on a pale road.
- **The offline message of the frame stays** while the strip says what it means for the next stretch.

## Left for later steps

- The pickers New's OSM and old Para choices open. D1 draws the way to them, not what they are.
- Points put in another order by dragging their rows.
- The ⋮ menu on a return trip, whose contents are not drawn.
- The route's details, the saves and Publish (step 4), and the recordings' strip (step 7), which share this step's parts and look as they did.
- Opening the studio away from a drawing brought back leaves the camera where the address says, as it did.

Signs drawn here by hand, in the repo's own style: a warning triangle, and a clock for something waited for (`common/map-signs.tsx`).

## Weight

The public page and the contributor page draw what they did, and no limit is raised: `shared` is 74.9 of 80 kB, MapLibre, React and the shared code 414.7 of 420 kB. The studio opens with 701 kB.

A line of 400 points at 1512 by 900, on a slow machine with no graphics card, before and after, in milliseconds of script:

| | Before | After |
| --- | --- | --- |
| A move of the mouse | 4.4 | 5.4 |
| A point added | 218 | 213 |
| Undo | 158 | 159 |
| A move of a dragged point | 146 | 152 |
| Forty wheels of the list | 2.2 | 2.6 |
| Twenty rows pointed at | 2.1 | 3.0 |
| A row picked | 159 | 195 |

A frame of the map takes a third longer there (183 against 133), as the map is a third wider with the panel over it rather than beside it.
