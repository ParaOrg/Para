# 10: OSM routes, old Para routes and the Public view

Status: resolved, but for where the places to check stand (see "What is left")

Figma: the pages `2:218` (K, OSM routes and old Para routes) and `2:219` (L, the Public view) of `uycUbCF0hKb8ORnzUCIZlm`, with their other states.

## What changes

- **The OSM routes page** (K1): the filter is one card whose sections open one at a time, the filters in use are chips, and a route that needs work says why beside its name. **On a phone the routes are cards** in place of the table.
- **One OSM route** (K2): its panel beside the table says what OSM knows, with a sketch of its line, its two ends and its gaps.
- **Starting from an OSM or an old Para route** (K3, K5): the studio's reading panel, with one search field and its own words for nothing asked, loading, nothing found and not loaded. **The route pointed at, or reached by keyboard, shows its line and its ends on the map before anything is drawn**; choosing one moves the map to it.
- **Places to check** (K4): the same amber number in the list and on the map, so red and green stay the line's ends. The hint names the likely start and end.
- **What commuters see now** (L1): the commuters' own page beside a panel that says **when the map was published and how many routes, hotspots and signboards are on it**.
- **Waiting for tonight's publish** (L2) has its own panel, in two lists: what reaches the map and what leaves it. **Choosing one shows it on the map.**

Which OSM and old Para routes are read, and how, is unchanged. So are what a start puts in the drawing, the rules for places to check, what counts as waiting (`waitingForPublication`) and the commuters' page. The date and the counts come from the published index the waiting list already read: no request and no field is added.

## Choices Figma does not settle

- **The commuters' page stands beside the panel,** not under it as drawn: it has its own search and cards at the same corner. Folding the panel away gives it the whole width. On a phone it keeps its size under the sheet, which is pulled down off it.
- **A waiting one is shown on the studio's map,** in the commuters' page's place, and the panel says so with a way back. The commuters' page cannot show what is not published, and is not changed for it. The Playground finds its map where it left it.
- **One that leaves the map** is drawn from the published map, as the studio's own no longer has it.
- **"Approved or put back"** is one word in the list: what the studio reads cannot tell the two apart.
- **A signboard counts once,** however many routes wear it, and a route once for its two directions.
- **Pointing at a route leaves the map where it is;** only choosing one moves it.
- **The mapper's sources of an OSM route stay** on its card, though Figma draws none.
- **An old Para route's card says "Verified" or "Never reviewed" as a note,** as Figma does; the list still says it in a word.
- **The map's credits keep clear of these panels:** right of the panel, and on a phone at the map's top left.
- **On a phone the hint leaves out the likely ends,** as Figma does; they are said to a screen reader.
- **The table hides Ref and Stops on a tablet,** where they do not fit.

## Left out, for the owner

- **"Last night's publish didn't finish"** (L1): the published map says only when it last changed, and a night with nothing to publish leaves the same date. Saying it would need a new field in the published files.
- **The studio's map tools over the commuters' page** (L1): the page has its own.

## What is left

- **The places to check move into the drawing's panel** (K4) once step 3 lands: the hints (`osm-routes/line-source-hint.tsx`) stand over the map in the place `LINE_SOURCE_HINT` gives them. Figma has them as the drawing panel's own content while a line comes from an OSM route, at its left on a computer and a tablet, and in the sheet on a phone. That file is the one place to change. A recording's hint (`contributors/actions/contribution-hint.tsx`) keeps the old look until then.
- `osm-routes/fit-to-line.ts` takes a `padding` here; step 3 moves the file to `common/` with other options. Whoever joins the two keeps both.
- The amber dashes over a gap on the drawn line (K4) are the drawing's own layer, not touched here.
