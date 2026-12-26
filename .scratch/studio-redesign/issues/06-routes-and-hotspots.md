# 06: Reading a saved route, and hotspots

Status: resolved

Figma: the pages `2:213` (F, reading a saved route) and `2:214` (G, hotspots) of `uycUbCF0hKb8ORnzUCIZlm`, with their other states.

## What changes

- **One panel reads everything**: the list, a route and a hotspot are the same panel (`common/reading-sheet.tsx`), floating over the map's left on a computer and a tablet, where its tab folds it away, and a sheet on a phone. A phone no longer shows the commuter's trip card.
- **The list on a road** (F1): a row for each route with its vehicle, ends, via and length; its line lights alone while a row is pointed at. **The vehicles are chips**, each with its count, and they narrow the map as they narrow the list.
- **A route** (F2, F3): its two ways as tabs, its length, fare and stops, Edit route, Extend and Export, then the stops, the signboards and the other routes from where it starts. A way not drawn yet has a tab that offers to draw it. Export asks which file.
- **Delete** (F4) asks as before and writes as before. When it stops halfway the panel says which of its steps are done, and **Try again** goes on from there.
- **Another editor's draft** (F5) is said over the buttons.
- **A hotspot's panel** (G5): what it is, the other boxes of its place with how far they are, its routes, then Edit and **Take down**. Take down is the button's word alone: the same `take_down` as before, and a route's end is still refused, naming the routes.
- **A hotspot is drawn in two steps** (G1 to G4, `panels/hotspot-panel.tsx`): its box, then its names and what it links. The form is up the whole time on every screen, so the map is never covered: a panel, and on a phone a card over the top and a sheet at the foot. Going back to the box keeps what was typed. The box takes its kind's colour, and the map moves only if the form would cover it.
- **Naming a box** says at once when its stop name joins it to a place (`shared-place-words.ts`).
- **A station's entry points** are a card each, with chips for the way it serves. An MRT-7 or Carousel station says why it has none.
- **The boxes a publish left** (G6) say that they are being looked at again after Try again.

What is written, and in which order, when a route or a hotspot is saved, approved, taken down or deleted is unchanged. So are the lock of another editor's draft and which side is the babaan.

## Choices Figma does not settle

- **Done and Next do the same** in the box step: both go on to the details. There a click on the map adds no corner; dragging one still moves it.
- **Next waits for three corners.** A box whose sides cross may go on, said in red, and the save refuses it as before.
- **Editing a saved hotspot opens on its box,** as drawing a new one does. So Approve on a draft of one's own is a step on, with its details.
- **The saves wait for the ground name,** and say so.
- **Leaving asks only when something would be lost.** Save as draft in that question goes to the details first, so a refusal is seen beside its field.
- **The editor's own draft can still be discarded** in the details, by a small button Figma doesn't draw.
- **A phone's handle works in the details only.** In the box step there is nothing more to show.
- **While an entry point waits for its tap on a phone,** the sheet holds only that and Cancel.
- **A recording's hint** ("A hintuan from a hinto") stands past the panel, and on a phone steps aside for the details.
- **The map tools and the credits stay** on a phone while a box is drawn. Figma draws none; the map's credits have to stay in sight.
- **A way not drawn yet** still offers an OSM or an old Para route to start from.
- **Another box of the place, pressed, is shown on the map,** as before; the panel stays on the one open.
- **Routes named in a refusal** read "A to B", as in the list.

## Left out, for the owner

- **The road's name over the list** (F1, "on Kalayaan Avenue"): a saved route has no street under each part of its line, so the title is "3 routes on this road".
- **"Liwasan is already a place"** in the hotspot form (G2): two boxes may share a name on purpose, which is how a place is made, so there is nothing to refuse.
- **Who wrote a hotspot, and when,** is no longer in the form, as in Figma; the panel says it of the editor's own draft.
- **The commuter's own parts of the phone's card** (picking a ride, the hours, discounted fares, how the line is known) are gone from the studio, as in Figma. They are on the public map and on the studio's Public view.
- **Square corners, the box's own sign and its name on the map** while it is drawn: the corners are the drawing's, shared with a route's points (step 3).

## Left for later steps

- Route details, saving and publishing a route (step 4), the Drafts list (step 5) and signboards (step 9) work in the new panel as they did.
- `common/draw-room.ts`, `common/use-draw-room.ts` and the panel's widths in `studio-hotspots.css` are the same as step 3's own. Whoever joins the two keeps one.

## Weight

The public page draws what it did. The studio no longer draws the public map's list, so those files leave the chunk both pages load (`route-cards`, now 2.7 of 4 kB) and `shared` (74.9 of 80 kB); MapLibre, React and the shared code are 414.7 of 420 kB. The files that are the public page's alone move to its own chunk.
