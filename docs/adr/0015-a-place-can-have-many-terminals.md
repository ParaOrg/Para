---
status: accepted
date: 2026-12-15
---

# A place can have many terminals

In Manila a place that people call by one name often has several terminals. The jeeps people board "in Cubao" leave from the EJeep Cubao Terminal or from Cubao Mercury: two terminals, two ground names, one place. Until now a place held at most one terminal, so the second had to be drawn as a hintuan, or given an informal name of its own that commuters do not say and that splits the place. On 2026-12-15 the owner lifted the rule. The decisions below are the owner's.

## The old rule, and why it changes

The owner set the rule on 2026-09-21 ("terminal one box max only", `PLAN.md` H4), so that the database would refuse a second SM Fairview terminal rather than silently double the boxes a route could end at. Migration 0007 enforced it with a unique index on a terminal's informal name. A review on 2026-10-03 found that two terminals both named "Tala", with no informal name, were both accepted, and the studio's pickers stood a route on whichever came first; migration 0014 made the index read the place as the app does (the informal name, else the ground name), and 0018 kept it on approved rows only, as `stop_terminal_place_unique`.

The worry was a route standing on a terminal no one chose. It is answered below by letting the editor choose the terminal within the place, rather than by allowing only one.

## Decision

- **A place may hold any number of terminals**, each a box of its own with its own ground name: `EJeep Cubao Terminal`, `Cubao Mercury`, both informally "Cubao". A place still holds any number of hintuans.
- **Route names stay by place, as commuters say them** (ADR 0002): `Cubao – Fairview`, whichever Cubao terminal its jeeps leave from. The trip names the terminal the route leaves from: "from EJeep Cubao Terminal". Its look waits on the owner's Figma.
- **Two routes that share both ends by place get a warning in the studio**, so the editor adds a `via` (ADR 0002's tie-breaker) where the two really differ. It is a warning, not a refusal: two routes from two terminals of one place may be different routes, or the same jeeps (next point).
- **The same jeeps leaving from two terminals:** the editor chooses. By default they are separate routes, one per terminal. One route with two starts stays ADR 0009's attached start, planned and not built.
- **The studio's head and tail pickers choose a terminal within a place**: Cubao ▸ EJeep Cubao Terminal, Cubao ▸ Cubao Mercury. The guess picks the place's terminal nearest the line's end, so a route no longer stands on whichever terminal came first.
- **A ride's Start and End sit on the route's own boxes**: the Start on the route's head box, the End on its tail box, not on the first or last box of their place that the line passes. With two terminals in one place, a line from Cubao Mercury that passes the EJeep Cubao Terminal on its way out starts at Cubao Mercury. This amends ADR 0012's rule (below).
- **Picking a place with several terminals in place search lists its terminals**, each by its ground name, rather than opening the first.

## Consequences

- **The database index goes, in its own pull request.** A separate migration drops `stop_terminal_place_unique`; the studio's refusal for it ("There is already a terminal called …", the `terminal_place_taken` code of `0022_draft_ops.sql`) goes with it. `route_ends_unique` stays as it is: it reads the route's own boxes and its `via`, so it does not refuse two routes from two terminals of one place. The studio's warning is what catches a shared name.
- **ADR 0002 is amended in one consequence.** "The pickers list places, never boxes" becomes: the pickers list places, and within a place with several terminals, its terminals. The name is still generated from places, with no override.
- **ADR 0012 is amended in where the Start and End sit.** Its first rule, the first box of the head's place that the line passes and the last of the tail's, put a Start on whichever terminal of the place the line met first. The Start and End now sit on the route's own head and tail boxes. Its other rules stand: a label stays at the line's own point when the line starts or stops in the box, the line beyond the ends is drawn as the rest of it, and the ride, its metres and its fare run between the Start and the End. One rule still reads both the labels and the ride: `src/features/routes/model/end-boxes.ts`.
- **Some rides change length, and perhaps fare, once it is built**: every direction whose line passes another box of its end's place before its own. The four Bagong Silang Kanan 5 directions set off from Phase 5, 450 m before their own Kanlaon box; ADR 0012 put their Start on Phase 5, and it moves to Kanlaon. The builder measures them on the published map of the day and lists them in the pull request, as ADR 0012 did.
- **Open: a line that passes another box of its end's place but never its own.** Bagong Silang Kanan 5 → Philcoa passes the Philcoa box on Commonwealth and never its own tail box, "Philcoa underpass to Memorial Circle"; ADR 0012 put its End on the Philcoa box. Until the owner decides otherwise, ADR 0012's rule stands for such a line, and a line that passes no box of the place keeps its label at its own point.
- **No new field in the published map.** The index already carries each direction's head and tail box, which the trip reads to name the terminal. Installed apps that have not updated name nothing new and keep ADR 0012's Start and End.
- **Nothing on today's map moves but the Start and End.** No place holds two terminals yet; a second appears when an editor draws one, after the migration.
- **The commuter app** (ADR 0008) shares `routes/model/`, so it gets the new Start and End from the same code.
