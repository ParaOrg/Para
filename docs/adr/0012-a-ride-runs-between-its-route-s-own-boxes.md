---
status: accepted
date: 2026-11-30
---

# A ride runs between its route's own boxes

A direction's line does not always start and stop at its route's ends. A Novaliches → Philcoa jeep runs on 2 km past its Philcoa box to turn round by Quezon City Hall, and the four Bagong Silang Kanan 5 directions set off from Phase 5, a box of the same place, 450 m before their own Kanlaon box. Until now a direction's Start and End were where its line starts and stops, and the ride, its metres and its fare ran the whole line. When the owner renamed Quezon City Hall (no longer informally "Philcoa") and the NHA Interchange ("Quezon Memorial Circle"), City Hall became a stop the line passes after Philcoa, and the list no longer matched the map. The owner's answers of 2026-11-30 decide it.

## Decision

- **The Start** sits on the first box of the head's place that the line passes, once the line passes the route's own head box: Bagong Silang Kanan 5 starts on its first Phase 5 box. A line that never passes its own head box keeps the Start at its first point.
- **The End** sits on the route's own tail box, the middle of the line's last pass of it. A line that never passes it keeps the End at its last point. The place rule is not used for the End: the last box of the tail's place along the line is another box on twelve published directions, each one whose line never passes its own tail box.
- Each stays at the line's own point when the line starts or stops in the box, and both stay when the End would come before the Start. One rule for the map's labels and the ride: `src/features/routes/model/end-boxes.ts`.
- **The ride runs between them.** A ride with no start leaves from the Start's box, and one to the End row stops at the End's box. With nothing picked, the trip's Distance, Expected fare and Estimated Time Arrival, and the studio's Transit line facts, run from the Start to the End. A ride to any other row is measured as before, to the middle of the first pass of its place's last box along the line (`rideCut`), so the End row's spot is the End label's, which a row's spot matches but for a box passed twice.
- **The list matches the map.** The hintuans the line passes before the Start are rows above it, and those past the End rows under it, each run past a full-width divider (the trip ends card's line, 0.6 px, Stroke/tertiary) that the rail runs through; a screen reader hears "Before the Start" and "Past the End". The same rows, on the rail, picked as any row is, on the trip card, in the studio's Route Stops and in the save panel's Route line, and its Stops count counts them (the coordinator's call). A row picked before the Start as the end, or past the End as the start, is ridden back along the line, as any such pick is.
- **A terminal past an end is no row.** The NHA Interchange stays on the map alone, named past the End as a stop is.
- **The map** keeps its labels on their boxes, names each hotspot the line passes beyond them on its box (boxes of one written name passed one after another, once), and leaves the line's own ends bare. The labels past an end are not buttons, and one whose stop is picked is left to its pin. With a ride picked, the line before the Start and after the End is drawn in the pale, with its stops.

## Consequences

- **Fares and ride lengths change, knowingly.** On the published map of 2026-11-30, the whole rides that change in pesos (regular): Novaliches → Philcoa 15.0 → 13.0 km, ₱36–38 → ₱30–32; Bagong Silang Kanan 5 → SM Fairview via Almar 10.8 → 9.4 km, ₱26–28 → ₱24–26, and via Maligaya 11.3 → 9.8 km, ₱28–30 → ₱24–26; → Philcoa 24.8 → 23.3 km, ₱54–56 → ₱52–54; → Novaliches 9.7 → 8.3 km, ₱24–26 → ₱22–24. Malaria → PITX, a bus with no fare rule, 45.4 → 43.2 km. Cuts of 40 m or less change no fare. A ride picked with no start on these directions loses its cut too.
- **The whole ride is worked out in the app**, with no published field (the coordinator's call): the index's full-line `metres` less what the trip's line runs before the Start and after the End, measured on the line the trip holds. On an overview that is a few metres off, and exact once the full line is read, which the trip asks for as it opens.
- **No migration, no relink, no republish.** The links (`route_stop`) are every hintuan the line passes, `sequence` where along the line it is first passed, and the list shows them in line order, so the studio writes the same links on save. The publish, the line files and the nightly map-data check are unchanged. Quezon City Hall is already linked to Novaliches → Philcoa.
- **Installed apps.** Nothing published changes, so an app that has not updated sees nothing new: it prices the whole line, lists Quezon City Hall between the Start and the End on Novaliches → Philcoa (as it has since the rename), and marks the Start and End where the line starts and stops.
- **Loops, trains, the ferry and the Carousel** are untouched on today's map: a loop has no ends to move, and no train, ferry or Carousel direction runs past its own boxes. The rule applies to them as to a road route; a train's fare stays by its stations, and only its Distance would move.
