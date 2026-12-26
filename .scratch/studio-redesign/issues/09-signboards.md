# 09: Signboards

Status: resolved

Figma: the page `2:215` (H, signboards) of `uycUbCF0hKb8ORnzUCIZlm`, with its other states.

The library's tables are still not on the live database: their migration waits for the owner's own yes (`.scratch/signboard-library/`). Until then a route's panel shows its signboards as pictures and Edit route adds them, as before; the suite checks that too.

## What changes

- **The boards on a route** (H1): one row for each, its picture on a white card, its name, its places and a switch. Those shown come first, in the order commuters see them, then the others from the places the route passes. Pointing at a row, or reaching it by keyboard, shows its board over its place on the map, with the route's own stop still in sight under it.
- **A listed file the library does not know** reads "Old board", and says to switch it off to take it away.
- **A route another editor holds** lists the boards it is published with, their switches off limits and the reason under them. It showed only pictures before.
- **The library** (H2) takes the route panel's place: the same panel on a computer and a tablet, and on a phone a sheet over three quarters of the map, where it covered the whole screen. Search and the two tabs stay at the top as the list scrolls. Each board stands on the map over its places, with the place's own T or H under it.
- **A new signboard** (H3): the picture alone first, then the name and the places. **New: the name says how many of its 80 letters are used.** A hotspot can be typed, or clicked on the map on a computer and a tablet; the board is drawn there at once.
- **One signboard** (H4): its picture, name, places with their kind, the switch for the route it was opened from, and the routes that show it as "A to B". Taking it out asks first, and says that the routes that show it keep it.
- **New and Drafts step aside while a panel floats** on a computer and a tablet (`panels/start-here.tsx`). They stood on top of the panel's title and its back arrow.

What a switch, an order, a name, a place or a picture writes is unchanged, and so are the limits on a name and a picture, when a picture is uploaded or removed, and how the same picture is known again.

## Choices Figma does not settle

- **The letters are counted from the first time the name is reached,** and stay. A missing name's message takes their place.
- **A form opens at full height on a phone, and pulling it down does not close it,** so what was typed is not lost to a slip. Its arrow, Cancel, Escape and the browser's Back do.
- **Clicking a place on the map is offered from a tablet's width.** On a phone the form covers the map.
- **While the boards are read, or can't be,** the pictures the route lists stay in sight, with nothing to switch.
- **A board taken out of the library keeps its name** on the routes that show it, with the same line as an old board.
- **When it is not known who holds a route** (that read failed), its boards are pictures: the panel already says so over its buttons, with Try again.
- **Escape goes back one step,** as the arrow does, and the focus returns to the row or the button it came from.
- **The map shows a chosen place by the board itself,** in place of the ring it had.

## Left out, for the owner

Nothing Figma marks New needed a database change.

- **A file over 100 kB before it is cleaned** is still refused in the words Edit route uses too ("Over 100 kB — a signboard is a few shapes and words."). Figma's words are the ones for a drawing still over 100 kB once cleaned, which the studio already says.

## Left for later steps

- The signboards inside Edit route (`panels/signboard-editor.tsx`), used only while the library is not there, keep their look; they belong to the drawing's panels (steps 3 and 4). Its refusal of a file that is no SVG has the new words, since both share them.

## Weight

The public page and the contributor page load what they did: `shared` 74.9 of 80 kB, MapLibre, React and the shared code 414.7 of 420 kB.
