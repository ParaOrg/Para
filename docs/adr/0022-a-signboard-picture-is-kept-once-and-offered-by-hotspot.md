---
status: accepted
date: 2026-12-24
---

# A signboard picture is kept once, and offered by hotspot

A signboard picture used to belong to the direction it was uploaded on. The same board on another route was uploaded again: 39 files for 23 pictures. On 2026-12-24 the owner asked for signboards by place instead, reused across routes and switched on from the route's card.

## Decision

- **The studio keeps a library:** each picture once, with a name and the hotspots it belongs to (`public.signboard`, `public.signboard_stop`). A picture is known by the SHA-256 of its cleaned SVG, so a file that holds a picture already there offers that signboard instead of a second copy.
- **A hotspot offers, an editor shows.** A direction that passes one of a signboard's hotspots is offered it. Only a switch shows it: that a jeep passes a place does not mean its board says so.
- **The direction's own list still decides what commuters see** (`route_variant.signboards`, in order). A switch changes that list in the editor's draft. The publish, the published files, the site Worker and the public map know nothing of the library ([ADR 0016](0016-signboards-are-served-from-r2.md)).
- **Copies uploaded before are joined, not moved:** a signboard knows every file name its picture has, and a direction that lists any of them shows it as on. No route was changed.
- **Taking one out of the library hides it there and changes no route.** Its file stays, and a direction that lists it can still switch it off.

## Considered

- **A list of signboards on each hotspot, shown on every route that passes.** Simpler, but it puts boards on routes that don't carry them, and gives commuters no order.
- **Directions that point at a signboard's id.** One place to change a picture, but the published map's shape, the publish and every draft would change with it, for a picture that is replaced seldom.

## Consequences

- Replacing a picture everywhere at once is not built: the new one is added, and switched on route by route.
- Two drawings that look the same and differ in one number are two pictures. An editor takes one out.
