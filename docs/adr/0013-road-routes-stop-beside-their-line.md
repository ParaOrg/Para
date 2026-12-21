---
status: accepted
date: 2026-11-30
---

# Road routes stop at the hintuans beside their line

A direction stopped only at the hintuans whose box its line passes: enters, or comes within 5 m of (`src/features/routes/geo/pass.ts`). A hintuan is drawn where people wait, on the kerb, and the line follows the road; where the road is wide the line runs a lane or two out, and misses the box. At the Globe Rotonda by SM Mall of Asia the routes run round more than 5 m from the MOA box, so none lists MOA, and the owner was stretching the box onto the road to make it count. On the published map of 2026-11-30 the Cubao, Philcoa and Pier jeeps up Quirino Highway missed Fairview Center Mall, Pearl Drive and North Fairview Petron by 0.1 to 2.4 m.

A drawn "boarding spot" on the road, per hintuan, was planned first and rejected by the owner: editors should not have to draw anything. On 2026-11-30 the owner chose an automatic rule, measured on the published map.

## Decision

- **A road route also stops at a hintuan beside its line**: the box within **20 m** of the line, **on the right of travel** (people board from the kerb, and the Philippines drives on the right), the line within that reach for **15 m at least**, and turning **no more than 45°** over 20 m each way where it comes nearest (a line turning away at a junction is not beside). A line that runs out and back past the box is judged leg by leg, whether it turns at a corner or round a tight curve, and a loop's reach across its seam is one leg, its stop the part level with the box on the side of the seam nearest it (a stop is one stretch, and a ride's cut one point). `src/features/routes/geo/beside.ts`.
- **The stop is the part of the line level with the box** (the owner, 2026-12-01): its green stretch, its place in the timeline (`sequence`) and the middle a ride is cut at, so a beside stop looks the size a passed one does and a box passed just before it keeps its order. On the map of 2026-11-30, Fairview Center Mall's stretch is 139 m (177 m along the whole reach) and Pearl Drive's 120 m (156 m); the passed stretches' middle half runs 27 to 134 m.
- **Place fallback.** Only a place whose boxes the line passes none of: where the line already passes a box of the place, a box of it beside the line adds nothing, so no row, dot, cut or fare already on the map moves.
- **Middle stops only.** Never a box of the route's own head or tail place, and the Start and End stay where the 5 m pass puts them (`end-boxes.ts` is unchanged, ADR 0012).
- **Road routes only.** A train, the ferry and the EDSA Carousel stop only at their own stations, which they pass.
- **One rule, `src/features/routes/model/stops-along.ts`**, for both sides of the studio's save (`hintuanLinksFor`, `linksThrough`), the save panel's preview, the publish (`beside-file.ts`), and the nightly map-data check. Which way is the right follows from the direction's own ends, so a line drawn from the far end is read the way it is driven.
- **The publish judges on the line the studio links on.** Each line file's beside stops are judged on the direction's full line as stored, not the thinned one the file brings, and laid on the thinned one through the points it kept; so a row the studio linked beside the line has its stretch however the thinning fell. Whether a place is passed, which leaves it no beside stop, is judged on the thinned line by the app's own 5 m stretches (`passStretches`), as a ride's cut reads them, so no row has neither a pass nor a stretch (P. Noval, 4.95 m from the full line and 5.2 m from the thinned, had neither on 2026-12-19). A linked row the rule does not find beside the line (a link written before a box moved, say) gets no stretch, and stays a warning in the map-data check; the check fails a file only when the rule, judged on the published line with half a metre to spare, finds the row beside the line and the file has no stretch for it, or when a stretch is not the line between its metres, within reach of its box, or when a row the rule finds beside the line has neither a 5 m pass on the published line, the app's own test, nor a beside stretch for its place. A row the line reaches that the rule does not find beside it (the left of travel, a sharp turn, a train's station) is a warning: no publish can mend it. Whether a place is passed counts any box the route stops at, a loop’s terminal too; the studio and the check's `besideIndex` measure it by the exact distance, and the publish by `passStretches` on the published line, as the app does.
- **The public page works none of it out.** It reads each line file's beside boxes, where each stretch lies along the line and the stretches themselves (`beside-source.ts`, `published-pass.ts`) for the green stretch, a ride's cut, a loop's first stop and the rows past the ends; a line that runs up a spur and back is cut where the publish placed it. The rule's code is the studio's, which registers it at its start, and stays out of the code the public page opens with (its 416 kB budget; the build check holds it out by path).
- **The studio says which routes stop beside a hintuan** (the owner, 2026-12-01): its hotspot panel's list of routes reads "beside" once after the route's name when every listed way of it stops beside the box, or after each way that does when only some do, in the panel's secondary words' token (`text-content-disabled`).

The numbers came from the published map (56 drawn directions, 152 hintuan boxes):

| R | pairs within R, either side | on the right | new rows, the whole rule |
| --- | --- | --- | --- |
| 10 m | 25 | 17 | 11 |
| 15 m | 60 | 23 | 13 |
| 20 m | 73 | 26 | 16 |
| 30 m | 93 | 26 | 16 |

Nothing on the right lies between 18 and 30 m, and almost everything further off on the left is a box across the road (Quiapo Church on eight directions, 14 m off). The right side is what keeps those out.

## Consequences

- **No migration.** The links are rows of `route_stop` as before.
- **The stored links lag until they are written again**, as in ADR 0010. The studio writes the rule on each save; the directions saved before it lack their beside stops until saved again, or until the relink paste file (`supabase/apply/README.md`, "The beside relink") adds them, followed by a republish. On the map of 2026-11-30 that is 16 links on 9 directions: Fairview Center Mall, Pearl Drive and North Fairview Petron on the Quirino Highway jeeps; the Arrow Waiting Shed each way and the UP Archaeology Waiting Spot on the UPLB bus; the UP CSSP waiting shed on the Ikot; and LRT-2 Santolan on the two Marcos Highway jeeps. The live tables later that day held 20 on 11, the relink's: those, the three Quirino Highway stops on the new PITX – S. Palay bus to S. Palay, and MOA on its way back. Until then the nightly map-data check warns "stops beside … but is not linked" for each.
- **Fares.** No ride already priced changes. A new row is priced to the middle of the stretch level with its box, as any row is to the middle of its pass.
- **Line files.** A line file whose line stops beside a box lists those boxes, `beside`, each `{ id, from, to }` with where its stretch lies along the file's line in metres, their stretches last in `pass`, one each, and its key counts them, metres and all; a `beside` of any other form keeps nothing, so a file from before the metres falls back to the 5 m stretches; a file with none keeps the key it had, so `PASS_RULE` is not bumped and an app from before still takes every other file's stretches. Adding the field is not a new shape. This change writes the nine line files again, as the nightly publish would. A line file out of step with the index (a slow network answering each from its own store) has the public page work its 5 m stretches out itself, as before, and paint no beside stretch until the two agree again; a ride’s cut at a beside row still reads the stretch that file brought, which lies on the very line it came with.
- **Installed apps** that have not updated list the new stops once the links are republished, since their timeline reads the links, but their own rule does not see them: no green stretch, and a row with no ride to price, as ADR 0010 accepted for stations.
- **No opt-out per stop.** Leaving out one wrongly added stop would need a column, for which the owner saw no case among the 16; the editor's remedy is the one there was, moving the box.
- **MOA, measured once published** (the live tables, 2026-11-30): its one direction near the box, PITX – S. Palay from S. Palay, runs 6 m from it, beside it at every R from 10 to 30 m. R stays 20 m.
