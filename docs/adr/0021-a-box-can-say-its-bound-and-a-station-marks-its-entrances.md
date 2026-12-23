---
status: accepted
date: 2026-12-22
---

# A box can say its bound, and a station marks its entrances

Amends [ADR 0010](0010-road-routes-list-the-stations-they-pass.md), [ADR 0012](0012-a-ride-runs-between-its-route-s-own-boxes.md) and [ADR 0013](0013-road-routes-stop-beside-their-line.md). Until now a direction stopped at every hintuan its line passes, whichever way it was going. Where a place has a box for each side of the road and the line comes within 5 m of both, both directions list both boxes. And a train's or the ferry's station is one box with nothing to say where people go in, or which entrance leads to which platform. On 2026-12-22 the owner asked for both, before launch.

## Decision

### A box's bound

- **A hotspot's box may say its bound:** Northbound, Southbound, Eastbound or Westbound. Only a direction travelling that way as it passes stops there; one going the other way skips it. A box with no bound works as before, and most have none.
- **Train and ferry stations take no bound** (the owner). Each is one box serving both ways, so a bound would have half the trains skip it. An MRT-7 station takes none either. Its line does not run yet, so the database holds no line for it, and the studio tells it by the note its import wrote (`takes-bound.ts`).
- **The studio offers a bound on hintuans alone**, an EDSA Carousel station too. A terminal is offered none: off a loop its links are an editor's ticks, which no bound changes. The database refuses one only on the stations whose line runs.
- **Travel is judged along the box's own axis**, north against south or east against west, in travel order whichever way the line was drawn. A direction more than 15° to the box's side of square across goes its way; more than 15° to the other, the other way. So a road running north-east is both Northbound and Eastbound.
- **Going the box's way for 40 m anywhere in the pass is enough.** A line may turn corners inside a long box: Ligaya → SPED comes into "Pasig Palengke, SPED" going east and leaves it, 635 m on, going west.
- **Otherwise it is read at the box first:** over 40 m of the line centred on the pass; if that is unclear, over 120 m; if still unclear, over the whole direction from its line's start to its end. The last settles EDSA by Balintawak, which runs due east there: a bus from Monumento to PITX is Southbound. A loop has no whole direction, so it stops at 120 m.
- **Still unclear, the box stays a stop.** One stop too many is seen sooner than one missing. A line that turns back on itself at the box rides both ways there, so it is unclear at once and stops.
- **A line that passes the box twice** stops if any pass goes the box's way, and is listed where that pass is.
- **A direction's own start and end take no notice of the bound** their boxes say: it stops there as with none, at the box's first pass even when a later one goes its way. The studio says which do, since the bound's own words say the others skip. A route an editor ticked for a terminal stays ticked; the ikots a terminal's box is linked to by their line follow the rule.
- **A box bound the other way is neither passed nor beside** (ADR 0013). So it does not count as its place passed, and another box of that place, beside the line, may become the stop. The part of a line that passes a box is judged as a pass alone, never again as beside it.
- One rule: `src/features/routes/geo/box-bound.ts` for the way a line goes, `src/features/routes/model/bound-rule.ts` for a direction at a box, asked by `stops-along.ts` and the studio's save.

### The links carry it

- **The studio decides at save.** Publishing a hotspot rewrites the box's own list of routes, so no route has to be saved again for the box itself.
- **The box alone is not enough: the save rewrites its place's other boxes too.** A direction that skips a box may be owed a stop at another box of the place, beside its line, that it was not linked to while it passed this one. Were only this box's list rewritten, the direction would lose the place. So a save that sets, changes or takes off a bound works out the links of every box of the place again, all with the bounds they then have, and makes a draft for each box whose links change. The drafts are published one after another, the bounded box first, and the links come out the same whatever order the boxes are saved in. All of this happens when the box is published: saving it as a draft writes nothing of the others, so discarding that draft leaves nothing behind.
- **The boxes are not published as one.** Between two publishes, or after one fails, a direction can be missing from the place. The studio says which boxes are left, with Try again for those boxes alone, and leaves alone a box that already has a draft, the editor's own or another's: publishing it would publish, or lose, work that is not finished. A draft the studio made for a box and could not publish is discarded. So that a box left is put right by its own next publish, a hintuan's links are worked out again whenever it is published at a place with more than one box, bound or not, or has, or had, a bound of its own: a draft from a studio before bounds has the links of both ways. The nightly map check warns of a place lost.
- **The public page reads from the links whether a direction stops at a box.** One with a bound that it is not linked to, and that is not its own start or end, is skipped (`skipsBox`): no green stretch, no babaan side, no ride cut there. So the map and the list agree.
- **A terminal is the exception**, should one ever have a bound: off a loop its links are an editor's ticks, which say nothing of the way a line goes, so a direction that is not ticked is judged by its line.
- **At which pass, the line says** (`stopPasses`, `src/features/routes/model/skips-box.ts`). A ride ends, and the Start and End sit, at a pass going the box's way, so the distance and the fare are those of the stop listed. The way a line goes is therefore worked out on the public page too, for boxes with a bound alone.

### Entry points

- **A station's entrances are entry points:** a point, and the bound it serves, or Both. They belong to the station, not to a route: LRT-1 and MRT-3 take Northbound, Southbound or Both; LRT-2 Eastbound, Westbound or Both; the ferry Both only.
- **"Entrance" is the public map's word, "Entry point" the studio's** (the owner). No names for them at launch (the owner).
- **When they show** (the owner): with a train's trip open, that line's for the trip's bound and Both, from about the zoom footbridges appear; with none open, every station's, at street zoom. Their look is the owner's to design first.
- A train's bound comes from its line's ends (`railBound`), never the compass: LRT-1 between Balintawak and Fernando Poe Jr. runs due east.

## Consequences

- **With no bound saved, nothing changes.** On the published map this was built on (70 drawn directions, 241 hotspots), every link comes out as it did, 915 worked out from the routes' side of the save and 914 from the boxes', and so does every line file.
- **Measured with each bound tried on each of its 161 road hintuans** (663 links): no direction is skipped by both bounds of an axis, the two sides of the save never disagree, and two directions are listed at a later pass. For three boxes the place would be lost without its other box's new link: Philcoa set Northbound (five directions), Malaria (two) and Fairview Center Mall (one). Directions running the same way past a box get one answer in 197 of 202 groups. In the other five the bound is set square across the road (Northbound where it runs due east), so the wider reading decides and they differ. The studio is to list who skips a box, so a bound on the wrong axis is seen.
- **A line that passes a bounded box both ways** is listed, and its ride cut, at the pass going the box's way: with the hintuan Welcom Rotonda set Eastbound, Cubao → Remedios is listed there 37 m further on, at its second pass. The green stretch is still drawn on both passes. The studio does not warn of it: that line stops at its right pass.
- **The published index stays shape 6.** Both facts are optional fields on a stop's row, left out when there are none; an app reads a bad value as none.
- **Installed apps** that have not updated list the right stops, since they read the links, and may still paint a skipped box green, as ADRs 0010 and 0013 accept.
- **Real bounds wait for a release.** A studio from before the rule links without it, so its next save of that box would bring the other way back.
