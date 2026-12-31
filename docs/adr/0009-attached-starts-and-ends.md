---
status: proposed
date: 2026-11-05
---

# Attached starts and ends

> Amended 2026-12-31 by [ADR 0023](0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md): the commuter apps do not share this code. The published fields reach them through the contract, and the rules are ported to their Kotlin core.

Some jeepney routes leave from more than one terminal yet are the same route: one main line, one name. Today the studio can only draw them as separate routes (or as an [extension](../../CONTEXT.md), which is a new route). On 2026-11-05 the owner decided to add **attached starts** and **attached ends**: a short extra line from another terminal that joins the main line partway along. The plan is `.scratch/attach/spec.md`.

## Decision

- A route can have attached starts and attached ends, several of each.
- The route keeps its main line and its name (the main start's). An attached stretch never renames it.
- On the return trip an attached terminal can be where the jeep ends. An attached start on one direction can be an attached end on the return.
- A ride from an attached terminal does not necessarily cost the same as from the main start, so each attached stretch needs its own fare information. How it is stored is open (see the spec).
- On the commuter map, attached stretches are drawn fainter than the main line. Tapping a terminal on an attached stretch shows the route as "A – Z (also from A2)". When a commuter is near an attached terminal, directions suggest boarding there.
- In the studio, Attach is a mode on the drawing toolbar, after Move, Snap and Draw. It reuses Snap and Draw rather than adding a new way of drawing, and the stretch snaps onto the main line where it joins. It goes through drafts and review like everything else. Attach and Extend stay separate tools.
- Storage idea, to confirm in Phase 1: each attached stretch belongs to a direction and holds its side (start or end), its own line, its terminal hotspot, and its join point as a distance along the main line.

## Consequences

- **The published map's files change shape.** Phones hold old copies of the index and line files (the installed app works offline), so the change must be additive: an old reader must keep working on a new file, and a new reader on an old one. The index already carries a schema number; whether the number moves or the fields are optional additions is open.
- **The public page's size budget is nearly full:** 412.3 of 413 kB gzipped (`scripts/checks/build-weight.mjs`). The commuter-side code (reading the stretches, drawing them faint, the card wording, the boarding suggestion) may need trimming elsewhere or the owner's OK to raise the budget.
- **One migration** adds the table (or columns) for the stretches, with Row Level Security like the route tables. `database.types.ts` is regenerated after it.
- The studio's review, draft and publish paths must carry the stretches, so a stretch is published only with its route.
- The commuter app ([ADR 0008](0008-the-commuter-app-is-react-native-expo.md)) shares the published map's reader, so it gets the new fields from the same code.
- Needs the owner's Figma for the Attach states and the faint look; no phase starts without the owner's Yes.

## Amendment, 2026-11-11: the join is a point, not a distance

Proposed with the rest of this record; it needs the owner's Yes before Phase 1 starts.

The storage idea above keeps a stretch's join point "as a distance along the main line". A distance is measured from the main line's start, so it goes wrong the day an editor redraws the main line anywhere before the join: the road is the same, the number now points somewhere else, and nothing notices.

- **Stored:** the join as a point (longitude and latitude), with the index of the main line's control point just before it. The point says where the stretch meets the road; the index says which pass of the line is meant where the line crosses itself or doubles back.
- **Derived, never stored:** the distance along the main line. The publish works it out from the point on every run, so it is always measured on the line as it is that day.
- **Checked:** the map-data check (`scripts/checks/check-map-data.mjs`) fails when a join lies farther from its main line than a set tolerance, naming the route and the stretch. A redraw that moves the road away from a join is then caught before it is published, not found by a commuter.
- **Published:** a direction's stretches are an optional array on that direction in the published map, added to what is there today. A file without the array reads as a direction with no stretches, and an app that does not know the array leaves it unread, so phones holding older copies keep working. This narrows the open question in Consequences: the fields are optional additions, and whether the schema number also moves is still open.

## Amendment, 2026-11-28: one fare, and the return is its own stretch

The owner's answers to the spec's open questions 1 and 6, and a Yes to the storage idea (with the join as a point, as amended on 2026-11-11). Phase 1 still needs the owner's Yes to start building.

- **Fares:** a ride from an attached terminal costs the same fare as the main line. This replaces "each attached stretch needs its own fare information" in the Decision above: no fare information is stored per stretch, and the ride card shows the main line's fare.
- **Return trip:** an attached end on the return is drawn separately, as its own stretch on the return direction. It is not derived from the outbound attached start.
- **Drafts:** where the Decision says a stretch "goes through drafts and review", read drafts and Publish: review was retired on 2026-11-05 (ADR 0003's amendment of that date).
- The status stays proposed until the owner's Yes to start building.
