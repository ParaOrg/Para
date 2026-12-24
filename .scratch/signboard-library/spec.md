# The signboard library: one signboard, many routes

Asked for by the owner on 2026-12-24. Today a signboard is uploaded again for every way of every route: the 39 files on the published map are 23 different pictures. Here a picture is kept once, with the hotspots it belongs to. A route is offered the signboards of the hotspots it passes, and an editor switches on the ones its jeeps carry.

Design: section 7 of the studio page (`5488:12528`), frames 7a to 7f, file `MGPQFPjemLbzjNqAI5Ny4D`. The owner chose hotspots as the areas. The map, some hotspots and some counts in the frames are samples.

## Decisions

1. **A direction keeps its own ordered list, as today** (`route_variant.signboards`, file names). A switch adds a file name to that list or takes it off, through the draft. So the publish, the published map's shape, the site Worker and the commuter app do not change, and nothing reaches a commuter before Approve.
2. **A signboard is offered, never shown, by its place.** Passing a hotspot does not mean a jeep carries the board, so only the switch shows one.
3. **The library is the studio's.** Two new tables: a signboard (its name, its file, a fingerprint of the cleaned picture, every file name the same picture already has) and its hotspots. Editors read and write them; the public and the publish cannot read them, and the backup can.
4. **Copies already uploaded are joined, not moved.** A signboard knows all the file names its picture has. A direction that lists any of them shows as on. No route is changed to bring the old boards in.
5. **The same picture is offered, not stored twice.** Adding a file whose cleaned picture is known offers the one that is there (7d).
6. **Taking one out hides it from the library** and changes no route: directions that list it keep it, and it still shows as on there, so it can be switched off (7e). Its file stays in the bucket.
7. **Replace picture is left out of this first version.** Files are immutable and cached under their names, so replacing one means changing the draft of every route that lists it. Until then: add the new picture, switch it on, switch the old one off.

## Tickets

1. `issues/01-library-database.md`: the tables, their rules and the old boards brought in.
2. `issues/02-library-studio.md`: the route card's switches and the library.

The database change is prepared, tested and shown to the owner. It is applied to the live database only on the owner's own yes.
