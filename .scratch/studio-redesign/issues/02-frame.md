# 02: The frame around the map

Status: resolved

Figma: screens B1 to B8 of page `2:209` of `uycUbCF0hKb8ORnzUCIZlm`, with their states. Page A (sign-in, the account menu, Settings, the credits) is built beside this one.

## What changes

- **One bar**: the studio's name, search, the four views and the account. Search stands open where the bar has room and is a button where it has not; on a phone the views fold into one menu.
- **New and Drafts** stand on the map's top left corner, and at the foot of a phone. New's menu says in a line what each choice is for; on a phone it is a sheet. Drafts counts the drafts and brings them all into view on the map. Signed out, Sign in stands in its place.
- **The map tools** are one column (`maps/map-tools.tsx`): zoom, my location, Map design, Overview and Help, at the bottom right of a computer and a tablet; at the top right of a phone, without zoom and Help. They rise with what stands at the map's foot.
- **Map design** is a card of pictures with Location Labels and Footbridges under them, and reads and changes the same store as Settings (`common/map-look.ts`). **Help** is the list of keys.
- **Overview** fits what is open: a recording, a route, the list, or every saved route.
- **Messages** (`common/messages.ts`, `panels/studio-messages.tsx`): whatever has something to say says it there, and one is on show, the newest. At the foot on a computer and a tablet, under the bar on a phone. Only a problem is red. Something done goes after 5 seconds, a problem stays until it is closed or no longer true.
- **Back to the route**, once the open route or list is no longer wholly in view.
- **Loading**: the studio's own cards (`maps/make-studio-map-loader.ts`), over the rules the map already had: slow after 8 seconds, failed after 30 with Try again, offline said as such. The saved routes say when they are being read, and offer Try again when they could not be.
- **Pointing at a saved route** names it.

## Choices Figma does not settle

- **The tools stand at the foot only where they fit**: a map 40 rem wide and a page 52 rem high, or 64 by 30. Elsewhere, a phone on its side among them, they are the phone's.
- **New and Drafts step aside** for a card's sheet on a phone, for a start picker and a hotspot's card (both stand in their corner), and while a line is drawn. A trip on a computer stands beside the map, so there they stay.
- **What stood at the map's top right stands beside the tools**: the Contributors map's On the map, the card of several points, a search area. On a phone the drawing's strip takes the whole foot.
- **Done with an offline connection.** Figma's message says changes wait until the connection is back. A save does not wait today, so the message says to save once back.
- **Offline, first time** keeps Try again under Figma's words, which ask for it.
- **The tools rest pale until the map is there**, with nothing for them to act on; Help works.
- **Help's keys are the machine's own**, Ctrl or ⌘, in place of Figma's line about a Mac.
- **Several routes on one road**: the name under the pointer says the topmost and how many more.

## Left for later steps

- What New's OSM and old Para choices open (step 3), the Drafts list (step 5), search's own cards (step 8) and the public view, which is the public page in a frame and has its own controls.
- Undo and View beside a message: the parts take an action, but nothing says one yet but Try again. "Publishing 2 routes…" has its look and nothing that says it.
- Signs drawn here by hand, in the repo's own style: plus, minus, a question mark, a tick in a ring, a cloud struck through, a route and a compass needle (`common/map-signs.tsx`).

## Weight

The public page's shared chunk falls from 79.9 to 79.4 of 80 kB, and MapLibre, React and the shared code from 419.8 to 419.2 of 420 kB: the contributor page's locator had been riding in it behind the locator's `index.ts`, and the studio's would have joined it.
