# The studio redesign

The studio at `/studio/` in the look of its own Figma file, `uycUbCF0hKb8ORnzUCIZlm` (a Parts page, the screens A to L, and a Prototype page). The commuter page's redesign is a file and a plan of its own, `.scratch/commuter-redesign/`, and is on hold.

## Decisions

1. **The new look goes over what already works.** How a route is saved, drafted, published and checked stays as it is.
2. **One list of colour names for both apps.** What the two Figma files share under one name is `--para-…` (`para-colours.css`); what one app alone has is `--commuter-…` or `--studio-…`.
3. **The studio is light only.** Dark is for commuters.
4. **The map's lines stay green and blue.** Its other paint changes only when a step says so.
5. **Buttons that are off stay pale** on purpose. Words that are read, a locked field's too, keep 4.5 to 1.
6. **No icon from the "Central" set** goes into this repo until its licence is checked.
7. The signboard library's database change needs the owner's own yes (step 9).

## Rules for every step

- A step that would have to change a save, draft, conflict or publish rule stops and asks.
- Only the studio changes: its look is held to `data-app="studio"`, which its page's `<html>` wears, and the public and contributor pages are compared before and after.
- The built screen is compared with its Figma picture on a computer, a tablet and a phone.
- The studio's browser suites for the part that changed pass.
- The public page's size limits are full (the shared chunk at 79.9 of 80 kB), so the studio's look stays out of the shared parts.

## Steps

| Step | What editors see | Needs |
| --- | --- | --- |
| 1 | One set of colours and parts: buttons, fields, rows and panels get the new look, nothing moves | |
| 2 | The frame around the map: the top bar with the four views, New and Drafts in the corner, map tools always in one place, messages, sign-in and account (A, B) | 1 |
| 3 | Drawing: the floating points list, the tool strip and every drawing state (D) | 2 |
| 4 | Route details, saving and publishing: details as their own step, one bar for Save as draft, Publish and Approve (E) | 3 |
| 5 | Drafts and two editors: the Drafts list, who holds a draft, clearing old ones (I) | 4 |
| 6 | Routes and hotspots: reading a route, boxes, terminals, hintuans and entrances (F, G) | 2 |
| 7 | Contributors: the list, the strip, flagged stops, and a route started from a recording (J) | 3 |
| 8 | Search: recent places, one kind at a time, the picked place's card on phones (C) | 2 |
| 9 | Signboards: boards on a route, the library, adding and changing one (H) | 6, and the database change |
| 10 | OSM, old Para and Public (K, L) | 3 |
| 11 | Last check on every size, by keyboard alone, then the old look is removed | 1 to 10 |
| 12 | On a phone, sheets that pull down to a small bar and are never closed by a pull; "Jeep", not "Jeepney" (M) | 11 |

Steps 5 to 10 can swap places.
