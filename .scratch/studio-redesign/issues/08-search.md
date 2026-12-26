# 08: Search

Status: resolved

Figma: screens C1 to C6 of page `2:210` of `uycUbCF0hKb8ORnzUCIZlm`, with their states. There is no tablet drawing: a tablet follows the frame (02).

## What changes

- **Open, the search is a card** 400 wide over the bar's foot, its field where the resting one stood. A tablet's magnifier opens the same card after the studio's name; on a phone it opens over the whole screen, with a back arrow.
- **Before typing**: the last eight places looked up, each with its own ✕, and a line saying that coordinates or a map link can be pasted. A pasted spot is among them now, by its coordinates.
- **Results**: a tile for each kind (a terminal's blue, a hintuan's green), the name whole with what is typed in bold, Draft at the right. Four of each kind, View all, and the chips.
- **One kind**: no heading over the list; the chip says which it is.
- **Nothing found**: what to try, then Look up in Google Maps and paste what is found. Under a chip: try another kind.
- **What is still coming** is three grey rows while nothing is listed, a line with a spinner after that. What did not load says so on its own, with Try again.
- **A picked place** has a card (`maps/search-picked-card.tsx`) under New and Drafts, on a phone a sheet at the foot, new there. Its ✕ ends the search: the words, the pin and the outline go with it. The map has a pin with the name beside it.
- **A barangay is outlined** as a city is, and **a street is drawn whole**, from the basemap's own street of that name (`maps/use-street-line.ts`), as the street files hold no line.
- **Take down or put back** has the new look. The question stays open until the database has answered, and says there what went wrong. What it does, who may do it and what it writes are as they were.

## Choices Figma does not settle

- **On a phone and a tablet one Escape closes the search**, and so does a pick, with its name kept in the field. It took two before.
- **The chips stay while the search looks.** Figma's Looking state has none; they would come and go at each letter.
- **The grey rows wait 300 ms**, so a fast answer does not flash them.
- **The credits stay under the results.** OpenStreetMap's and Overture's licences ask for them; Figma does not draw them. So does Look up in Google Maps, as a line, for a place none of the results is.
- **The kind is what Para knows**: "Place of worship", "Clothing store · Overture". Figma names a city after each kind; the files have one for streets and barangays only.
- **Coordinates keep five decimals**, as they had.
- **An outline goes with the next pick.** It stayed before, under a card that would now name something else.
- **An outline that did not load** is said on the picked place's card.
- **Where New and Drafts are not there**, the card stands right of the panel at the map's left; under the drawing's tools while a line is drawn. While drawing, and on the Contributors map, a phone's card stands at the top, as the foot is taken.
- **The outline keeps the dots** it shares with the public map, where Figma draws dashes. The street's line is the same purple: Figma's violet is a chosen route's.
- **A long street on a phone may show its pin alone** until the map is zoomed in: the basemap names no street before zoom 12, and Aurora Boulevard later still.
- **What a take down did** is said under the list, with a tick; Figma has no picture of it.

## Left for later steps

- Choosing a route's end by search (step 4).
- The public map's own outline is not always drawn: an outline read while the map's tiles are still coming waits for something that never happens (`useAreaOutline`). The studio waits for the tiles first (`maps/use-drawable-outline.ts`); the shared rule was left as it is.
- Signs drawn here by hand: a folded map and a crosshair (`maps/search-glyphs.tsx`).
