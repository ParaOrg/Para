# 14: The signboard collection, by city

Status: resolved

Figma: page `183:543` (O) of `uycUbCF0hKb8ORnzUCIZlm`: all cities `184:5`, one city `185:879`, from a route `185:1062`, phones `186:1468` and `186:1707`, No city yet `186:2083`, nothing found `186:2230`.

## What changes

- **The signboard library opens as a window** over the map, or a sheet over nearly all of a phone's screen, with every signboard's picture on a card. The same buttons open it: **Signboards** beside Drafts, and **All signboards** on a route's card.
- **The signboards are put in order by city**, the city with the most first, with a list of the cities to pick one by. Those with no hintuan area yet, or outside every city, are under **No city yet**.
- **From a route, each card has a switch** that puts the signboard on the way on show. Those of the places the way passes stand first, under **Fits this route**, and again in their city.
- **Search finds a city too**, besides a signboard's name and its areas, and looks in every city whichever was picked.

Pressing a card opens the signboard as before, in a panel beside the map, where its hintuan areas can be picked. Going back returns to the window with the same search and city. How a route is saved, drafted and published is unchanged, and so are the database and the commuters' and contributors' pages.

## How it is built

The window is `collection-window.tsx` and what is in it `collection-*.tsx`, in `features/studio/signboards/`. A signboard's city is worked out, not stored: `signboard-cities.ts` takes the one most of its hotspots stand in, from the city outlines place search already reads (`data/use-cities-query.ts`). A hintuan area put on a signboard therefore puts it in its city at once.

## Choices Figma does not settle

- **A signboard over two cities is listed in one:** the one with most of its hotspots, or the first by name.
- **When the cities can't be read,** every signboard is listed together, with Try again.
- **When the route is being changed by another editor,** the switches are there but off, with the reason over the list.
- **The signboards no longer stand on the map behind the list,** which the window covers. An open signboard still does.
