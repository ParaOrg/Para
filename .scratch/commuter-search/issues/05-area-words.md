# 05: Area words for a row

Status: built by the pull request for branch claude/commuter-search-05-area-words
Type: task
Blocked by: none. Open question 6 in `../README.md`: answered, the area index's boxes (the owner, 2026-12-22).

## What to build

Rows and the place card say "kind · area" (frames 3 and 6):
- "Hintuan · Cubao, Quezon City"
- "Mall · Cubao, Quezon City"

Frame 3 also draws a street name in a hintuan's words ("Hintuan · Aurora Blvd, Quezon City"). A barangay's box can't give a street, so this ticket gives the barangay and city only.
- "University · Sampaloc, Manila"

Today a hotspot and a landmark carry no area. An area row already has its own words (`areaDetail`: "Barangay · Quezon City").

**`areaWordsAt(point, areas)`** (`routes/search/area-words.ts`, pure):
- The barangay and its city or municipality for a point, from the area index the search already reads (`use-areas.ts`).
- The barangay is the smallest by box area whose `bbox` holds the point; the city is its `parent`.
- It returns the words and their parts, so ticket 06 can bold a typed match in them. With no barangay found it returns the city alone; with neither, null, and the row says its kind alone.
- **Where it comes from:** the area index's boxes, not outlines, so near a border it can name the neighbour (open question 6). The doc comment says so, in one line.

**`kindWords(row)`**: the kind before the dot.
- Para's: "Terminal", "Hintuan", and for a station its line ("LRT-2 station"), from the hotspot's `line`.
- A landmark's: `LANDMARK_KIND_LABEL`.
- A street: "Street".
- A route: its mode label (ticket 04).

**What the rows show while the area index loads:** the kind alone, then the full words once it is read. No row waits for it.

## Acceptance checks

- **Unit checks** in `tests/unit/area-words-test.mjs`:
  - a point inside one barangay;
  - inside two overlapping boxes (the smaller wins);
  - outside every barangay but inside a city;
  - outside all;
  - a barangay named by its number ("Barangay 45", as `area-search.ts` labels it);
  - each kind's words.
- **Timed** over the published hotspots: well under 1 ms a row on a laptop, or the boxes get a grid. Said in the PR.
- CI green.

## Files likely touched

New: `src/features/routes/search/area-words.ts`, `tests/unit/area-words-test.mjs`.
