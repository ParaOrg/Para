# 13: Ride colors, a way into the signboards, and a signboard on a whole area

Status: resolved

Figma: page `170:2` (N) of `uycUbCF0hKb8ORnzUCIZlm`: the lists `170:7`, `170:103` and `170:301`, the button and New `170:456`, `170:519` and `170:622`, the library `171:2091` and `171:2277`, the area `171:2434`, `171:2579` and `171:2740`.

## What changes

- **A route's tile has its ride's color** in the studio's lists (the routes on a road, a hotspot's routes, Drafts, a signboard's routes): Jeep blue, bus and P2P bus orange, UV Express gray, EDSA Carousel red, modern e-jeep white with a thin edge, LRT-1 green, LRT-2 purple, MRT-3 yellow, ferry dark blue. The ride's name is still written under it, so the color is never alone. Lines on the map keep their colors.
- **A Signboards button beside Drafts** opens the library with no route open, on a computer and on a phone. **New** has a **Signboard** choice. Both are there once signed in, and the library steps aside for a route or a hotspot that opens.
- **A signboard is put on a whole hintuan area.** Choosing any hintuan, by name or on the map, brings its area: every hintuan and terminal people call by that name. The card says what the area is made of, an arrow lists it, and one dashed outline goes round it on the map.

A signboard was already offered by place, so a hintuan added to an area later is in it by itself, and nothing in the database changes. How a route is saved, drafted and published is unchanged, and so are the commuters' and contributors' pages.

## How it is built

The colors are in `features/studio/common/ride-tones.ts`. The library (`signboard-library.tsx`) no longer needs a way: `route-signboard-library.tsx` gives it one, for its switches. What an area holds is in `signboard-places.ts`, and its outline in `area-ring.ts` and `use-area-rings.ts`.

## Choices Figma does not settle

- **An area of one hintuan** is only named in the list, with no count.
- **On a phone the credits' ⓘ and the scale stand above the three buttons,** which run nearly from side to side.
- **New's accessible name is still "New route, terminal or hintuan".**

## Left out, for the owner

- **Unticking single hintuan of an area.** The table keeps which hintuan a signboard is on, and one left out could not be told from one drawn later. It needs a small change to the database.
- **A tricycle's color:** its tile stays plain.
