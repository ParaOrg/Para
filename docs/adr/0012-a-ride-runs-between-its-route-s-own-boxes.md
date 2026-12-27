---
status: accepted
date: 2026-11-30
---

# A ride runs between its route's own boxes

> Amended 2026-12-02: a row's ride ends at the last box of its own run, not of its place. See [the amendment](#amendment-2026-12-02).

> Amended 2026-12-15: where a direction's own end box is a terminal, its Start or End sits on that terminal, not on the first or last box of its place that the line passes; an end whose own box is a hintuan keeps this ADR's rule. See [ADR 0015](0015-a-place-can-have-many-terminals.md).

A direction's line does not always start and stop at its route's ends. A Novaliches → Philcoa jeep runs on 2 km past its Philcoa box to turn round by Quezon City Hall, and the four Bagong Silang Kanan 5 directions set off from Phase 5, a box of the same place, 450 m before their own Kanlaon box. Until now a direction's Start and End were where its line starts and stops, and the ride, its metres and its fare ran the whole line. When the owner renamed Quezon City Hall (no longer informally "Philcoa") and the NHA Interchange ("Quezon Memorial Circle"), City Hall became a stop the line passes after Philcoa, and the list no longer matched the map. The owner's answers of 2026-11-30 decide it, with the coordinator's calls where the owner left one to us; each is named below.

## Decision

### Where the Start and End sit

- **The Start** sits on the first box of the head's place that the line passes (the owner): Bagong Silang Kanan 5 starts on its first Phase 5 box, before Kanlaon.
- **The End mirrors the Start** (the owner, 2026-11-30): it sits on the last box of the tail's place along the line, the middle of the line's last pass of it. It replaces the coordinator's first call, to keep the End on the route's own tail box.
- **Every route, 2026-11-30** (the owner): the Start and the End sit on those boxes whether or not the line passes the route's own head or tail box. Only a line that passes no box of the place keeps its label at its own point. This replaces the first rule's gate, under which a line that never passed the route's own box kept the label at its own point. It came from Bagong Silang Kanan 5 → Philcoa, whose End sat at its tip near Old Capitol: its own tail box, "Philcoa underpass to Memorial Circle", lies close to the line but is never passed, while the line passes the Philcoa box on Commonwealth. The End now sits on that box, and the line is still drawn on past it.
- Each stays at the line's own point when the line starts or stops in the box, and both stay when the End would come before the Start. One rule, mirrored, for the map's labels and the ride: `src/features/routes/model/end-boxes.ts`.
- Amended 2026-12-22 by [ADR 0021](0021-a-box-can-say-its-bound-and-a-station-marks-its-entrances.md): a box of the place bound the other way is passed over; the route's own box never is.

### The ride and its fare

- **The ride runs between them** (the owner). A ride with no start leaves from the Start's box, and one to the End row stops at the End's box. With nothing picked, the trip's Distance, Expected fare and Estimated Time Arrival, and the studio's Transit line facts, run from the Start to the End. A ride to any other row is measured as before, to the middle of the first pass of its place's last box along the line (`rideCut`), so the End row's spot is the End label's, which a row's spot matches but for a box passed twice.
- **The whole ride is worked out in the app**, with no published field (the coordinator): the index's full-line `metres` less what the trip's line runs before the Start and after the End, measured on the line the trip holds.
- **The studio's fare small print** reads "Estimate · ‹the fare guide› · from the Start to the End" (the owner), not "length of this line".

### The timeline

- **The list matches the map** (the owner). The hintuans the line passes before the Start are rows above it, and those past the End rows under it, picked as any row is. A row picked before the Start as the end, or past the End as the start, is ridden back along the line, as any such pick is (the coordinator: the general rule kept).
- **A terminal past an end is no row** (the owner). The NHA Interchange stays on the map alone, named past the End as a stop is.
- **Their look** (the owner): the same rows, on the same rail, each run past a thin full-width divider, the trip ends card's line (0.6 px, Stroke/tertiary), that the rail runs through on a ride. The outermost row past an end carries the ringed dot, as the rail's Top or Bottom, and the Start or End row keeps its S or E badge on a plain dot.
- **Screen readers** hear "Before the Start" and "Past the End", said unseen before the name of the first row past each end, never as a list item of its own.
- **In the studio** the same rows show in Route Stops and in the save panel's Route line, with the same divider and words, and Route Stops' Stops count counts every listed row (the coordinator).
- **The timeline is a chunk of its own** (the coordinator, for the budget of the code both pages open with): fetched once the map is idle and the browser has a moment, after the first screen's tiles, so it is normally in before a trip opens; precached with the public page, so a trip opened offline lists its stops. A trip opened before it is in shows its ends and tiles, and the timeline comes a moment later below them, with no placeholder and no space held (the owner).

### The map

- It keeps its labels on their boxes, names each hotspot the line passes beyond them on its box (boxes of one written name passed one after another, once), and leaves the line's own ends bare (the owner).
- **A label past an end that is a row picks it when tapped**, as a stop's dot does, so the map and the list agree (the owner, picked "as any stop"; the coordinator first had them inert, then reversed it). A terminal there is no row and no button. A label is left to the pick's pin when any box it stands for, or its row, is the pick or the start.
- **A label wears the ride's S or E** where a ride picked starts or ends at it, either way round: a ride from a stop past the End back to the End row ends on the End's label, its E there.
- With a ride picked, the line before the Start and after the End is drawn in the pale, with its stops (the owner).

## Consequences

- **Fares and ride lengths change, knowingly** (the owner). On the published map of 2026-11-30, the whole rides that change in pesos (regular): Novaliches → Philcoa 15.0 → 13.0 km, ₱36–38 → ₱30–32; Bagong Silang Kanan 5 → SM Fairview via Almar 10.8 → 9.4 km, ₱26–28 → ₱24–26, and via Maligaya 11.3 → 9.8 km, ₱28–30 → ₱24–26; → Philcoa 24.8 → 23.3 km, ₱54–56 → ₱52–54; → Novaliches 9.7 → 8.3 km, ₱24–26 → ₱22–24. Malaria → PITX, a bus with no fare rule, 45.4 → 43.2 km. A ride picked with no start on these directions loses its cut too.
- **Every route, 2026-11-30: more fares change** (the owner). Dropping the gate moves labels on ten directions of the published map of 2026-11-30. Three fares change (regular): Bagong Silang Kanan 5 → Philcoa 23.3 → 21.4 km, ₱52–54 → ₱48–50 (its End about 2 km back, onto the Philcoa box); Philcoa → Bagong Silang Kanan 5 22.9 → 20.8 km, ₱50–52 → ₱46–48 (its Start about 2 km on, onto Philcoa Uncle Johns, and its End 30 m back, onto Phase 5); Novaliches → Bagong Silang Kanan 5 9.02 → 8.99 km, ₱24–26 → ₱22–24 (its End 30 m back, onto Phase 5, across the 9 km fare step). The other seven keep their fares: Philcoa → Novaliches (its Start 738 m on, onto Philcoa Uncle Johns), Pier → Philcoa (its End 87 m back), both SM Fairview → Bagong Silang Kanan 5 (their Ends 30 m back, onto Phase 5, and the Start via Maligaya 32 m on), Capitol → SM Fairview (64 m), Cubao → SM Fairview (34 m), and Malaria → SM Fairview, an e-jeepney with no fare rule (its Start 94 m on, its End 112 m back). Quezon City Hall becomes a row past the End on Bagong Silang Kanan 5 → Philcoa, and a row before the Start on Philcoa → Bagong Silang Kanan 5 and Philcoa → Novaliches.
- **The whole ride on an overview** is a few metres off, and exact once the full line is read, which the trip asks for as it opens.
- **No migration, no relink, no republish.** The links (`route_stop`) are every hintuan the line passes, `sequence` where along the line it is first passed, and the list shows them in line order, so the studio writes the same links on save. The publish, the line files and the nightly map-data check are unchanged. Quezon City Hall is already linked to Novaliches → Philcoa.
- **Installed apps.** Nothing published changes, so an app that has not updated sees nothing new: it prices the whole line, lists Quezon City Hall between the Start and the End on Novaliches → Philcoa (as it has since the rename), and marks the Start and End where the line starts and stops.
- **Loops, trains, the ferry and the Carousel** are untouched on today's map: a loop has no ends to move, and no train, ferry or Carousel direction runs past its own boxes. The rule applies to them as to a road route; a train's fare stays by its stations, and only its Distance would move.
- **The code both pages open with** is about 2.7 kB lighter with the timeline in its own chunk, which keeps it under its budget with the rows past the ends in.

## Amendment, 2026-12-02

A ride to a row now ends at the last box of the row's own run, the boxes of its place the line passes one after another, not at its place's last box along the line (the coordinator). The MRT-7 stations put a station between two boxes of one place, so the card lists that place twice, and its first row rode past the station's row: Novaliches → Tala's first SM Fairview, its terminal, rode on to the babaan past Mindanao Avenue (2516 m, not 4380 m), and Ortigas Ave. → Quezon City Hall's first Philcoa, Uncle Johns, on past University Avenue (10017 m, not 11355 m). Another place's stop between two boxes of the place ends the run: a box the line passes, or a stop beside the line (ADR 0013); the route's own ends' places do not, as they are no rows. The rows past the ends are filed by the same run (`splitAtEnds`), so the list and the ride agree. On a loop a place at the seam is one row, its first box's, and its run goes on round past the seam to that box. One rule, `src/features/routes/model/row-run.ts`, read by `rideCut` and `splitAtEnds`. No other row of the published map of 2026-12-02 moves.
