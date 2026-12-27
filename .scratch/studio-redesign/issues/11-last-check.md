# 11: The last check, and the old look removed

Status: resolved

Figma: the pages `2:208` to `2:219` (A to L) of `uycUbCF0hKb8ORnzUCIZlm`, each frame beside the studio at 1512x900, 834x1100, 390x844 and 360x740, with its other states.

## What changes

- **The studio's files name the studio's own colours.** What still wore the old names wears `para-…`; every one of them already had the same value, so nothing looks different. That holds for the signboard editor inside Edit route too, which otherwise stays as it was until the signboard library is live.
- **Eighteen old colour names left `studio-tokens.css`:** no part of the studio reads them any more. The ones still there are read by parts the studio shares with the other two pages.
- **What nothing used is gone:** the route line's old panel (`panels/route-line.tsx`), the old sheet's classes (`panels/sheet.ts`), one icon, seven exports of the studio's `index.ts` and four props no caller passed.
- **The details, a new place and rows of places are set as Figma draws them** (E1, E2, F1, F2): rows start at the panel's inner edge, a place on a route is 44 px tall, the new place's labels read as the hotspot's own do, and its two kinds and the ikot's box are the size of the other fields'.
- **Drafts are framed clear of a phone's map tools** and of the list's sheet, and a long name is cut sooner there. So is a line looked at before a drawing starts from it.
- **A line started from a recording, an OSM route or an old Para route is whole on a phone:** its start used to stand under the strip's note, worst at 360 wide.
- **The strip's note stays on a phone** after a tool is tapped. It used to stay hidden, as a tapped tool is taken for one pointed at.
- **By keyboard:** the map shows its focus ring, which the box around it cut off, and so does the handle of a phone's card. A drawing opened or closed leaves the focus on the map, a start picker closed on nothing leaves it on New, and Try again in the Public map's panel leaves it in the panel. All of these used to drop it.
- **Ikot, not loop,** in the last messages that said it.

What is saved, drafted, approved, discarded and published, who may do what, and the commuters' and contributors' pages are unchanged.

## Choices Figma does not settle

- **The map's own focus ring** is drawn inside its edge, in the studio's violet.
- **The two kinds of a new place** have no heading in sight, as in Figma; a screen reader is still told what is asked.
- **A drawing that opens gives the map the focus,** not its panel: the next thing done is on the map, and Edit route already did so.

## Where it differs from Figma on purpose

Each was decided in its own step: the map's scale bar and credits, which Figma leaves out; the map's tools on a phone's cards and drawings; the extra credit for where the map is served from; the commuters' page beside its panel.

## Left out, for the owner

- **An OSM route opened while another is open** (K2): closing it goes back to the one before, not to the table, since closing is the browser's Back.
- **"Loop" on an old Para route's card** (K5) is the old app's own word for its shape, also for some routes that go out and come back.
- **"Approve"** is what Figma writes on the buttons, while `CONTEXT.md` says publish.
- **"Jeepney" and "Jeep"** are both in use for the vehicle: the fields say the first, a route's card and Figma's settings the second.

## Left over

- Place names stand under their pins, where Figma has them above.
- Arrows along a recording are larger than Figma's.
- The amber dashes over a gap on the drawn line (K4).
- Reordering points by dragging their rows, and the "…" menu on a return trip.
- The arrow in a select field is 24 px, where Figma draws it 20 (`design-system/primitives/select-field.tsx`).
- A recording's hint in a card over the map (step 7).
- Marks of drafts close together cover each other when the map is far out (step 5), a little more on a phone now that they keep clear of its tools.
- At 360x740 with a tall sheet, the strip's note stands over the map's Overview button, and the map's scale can stand over a point.
- "Close the ikot" follows the line's start, so it goes under the top card when that start is at a phone's top edge.

## Weight

The public page and the contributor page load what they did: `shared` 74.9 of 80 kB, MapLibre, React and the shared code 414.7 of 420 kB. The studio's stylesheets are 0.6 kB lighter.
