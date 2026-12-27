# 12: Sheets that pull down out of the way

Status: resolved

Figma: page `161:13862` (M) of `uycUbCF0hKb8ORnzUCIZlm`, on phones 390x844 and 360x740.

## What changes

- **Every studio sheet on a phone has a third, small height:** a 76 px bar with the handle, what the sheet is, one line of what it holds, and an arrow. Half and full are as they were.
- **Pulling down never closes a studio sheet.** It goes to half and then to the bar; only its back arrow, its X or Escape closes it. The commuters' and contributors' sheets still close as they did.
- **A press anywhere on the bar, or a pull up, opens it** at the height it had.
- **Nothing is lost under the bar:** what was typed, the points, the tab, the filters and how far a list was scrolled. What is hidden is out of reach of the keyboard and of a screen reader, and its buttons (Publish, Use line) come back with it.
- **Something chosen on the map opens the sheet at half,** the same thing chosen again too: a line, a hotspot, a flagged stop, a draft, a recording. Moving the map does not. A point put down while drawing does not either.
- **While drawing, the tools and their note stand just above the bar,** and Overview fits the line in the room the bar leaves.
- **The map's scale lets a tap through** in the studio: a point or a corner under it can be pressed.
- **By keyboard:** the arrow is a button named for its sheet ("Open Recordings"). The focus goes to it from what the bar hides, and back to where it was when the sheet opens.
- **An editor reads "Jeep", never "Jeepney":** the Vehicle field and the OSM and old Para rows, tabs and cards ("Modern e-jeep" for the modern one). What is stored, sent and searched is unchanged, and so is the commuters' filter.

What is saved, drafted, approved and published, and the commuters' and contributors' pages, are unchanged.

## How it is built

The rules are in `features/studio/common/sheet-rests.ts`, the bar in `small-bar.tsx`. Two kinds of sheet use them. A card or a list (`ReadingSheet`, the Public view's `PublicPanel`) is a `BottomSheet` whose lowest height is the bar, by options that sheet already had. A form or a recording (`route-form-frame.tsx`, `hotspot-form-frame.tsx`, `contributors-panel.tsx`) gives what is in it its height by a context (`small-sheet.ts`): `SheetBar` draws the bar and `SheetBody` puts the rest out of reach.

## Choices Figma does not settle

- **What the bar says where Figma draws none:** "New signboard" over "Not saved" or "Its picture first"; a signboard over "On 3 routes"; the old Para picker as the OSM one; "Take a part" over the length and the ride; the choice of an end over "Near the line’s start"; Extend over the route's ends; and, while something is read or could not be, that in the same few words as the sheet.
- **A route already chosen in a start picker** is the bar's line, in the count's place.
- **A pull from the bar stops at half at least.** One of more than 60% of the map goes to full.
- **A box being drawn and an entry point being placed have a handle now.** They had none, and there was nothing to pull. The box's sheet is about 10 px taller for it.

## Where it differs from Figma on purpose

- **"9 routes on this road" says the way they go, "Going west".** Para has no name for the road tapped.

## Left out, for the owner

- **The short choices over another sheet, and the questions, stay as they are:** the card of the points selected, the recordings' filters, "On the map", New's choices, the place picked in search, the tools' own cards, and Delete, Discard and leaving.
- **A form's sheet jumps to its height as the finger lifts,** where a card follows the finger. The forms did so before.
- **A hotspot tapped while a route is open** opens behind the route's card, as it did before.
- **"Jeepney, bus and train routes"** in the studio's Map sources is the map's own credit, which commuters read too.
