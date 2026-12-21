# 03: Before typing: chips and recents

Status: built by the pull request for branch claude/commuter-search-03-chips-recents
Type: task
Blocked by: 01, 02. Open question 3 in `../README.md`, recommended answer approved by the owner, 2026-12-22.
Design: frame 2 (Figma `5385:2707`); the parts `CategoryChip` and the studio's `SearchResultRow`; the history icon from Icons.

## What to build

With the field focused and nothing typed, the raised sheet shows two things.

**The chips:**
- A row that scrolls sideways: Terminals · Stations · Malls · Schools, each a `CategoryChip` with its icon (Terminal, the station placeholder, Maki shop, Maki school).
- Each lists that kind nearest first, near the commuter when location is on, else near the middle in sight. Read the commuter's position in the tap's handler, never during render, as `usePlaceSearch` does.
  - **Terminals:** Para's hotspots of kind terminal.
  - **Stations:** Para's rail and Carousel stations, and the landmark file's `station`.
  - **Malls:** `mall`.
  - **Schools:** `school` and `university`.
- What the list looks like once a chip is tapped is open question 3: build the recommended answer (the chip picked, up to 40 rows nearest first, each with its distance) behind one small component, so a changed answer changes one file.

**Recents** (`routes/search/recent-picks.ts` and `use-recent-picks.ts`):
- The last 8 picks, newest first: places (a Para place, a hotspot, a landmark, an area, a street) and routes (ticket 04). Never a Go here trip.
- A pick already on the list moves to the top.
- **Kept on this phone only:** `localStorage` under `para-recent-searches`, through ticket 02's `kept-list.ts`, with its own Zod schema: key, kind, name, detail, and what to open (a hotspot id, a route id, a landmark id and point, an area, a street's box).
- **Read as it is drawn:**
  - a list that can't be read or doesn't parse reads as none (`console.warn`, never an empty catch);
  - a hotspot or route no longer on the published map is left out.
- **A row:** the history icon, the name, "kind · area" under it (frame 2: "LRT-2 station · Quezon City", "Route · Jeep"), and ✕ named "Remove from recent: {name}".
- The detail is kept as the row said it when picked; before ticket 05 lands that is the kind alone.
- "Recents" heading with "Clear" on its right. Each says what it did in the live region.
- A recent tapped opens what it names as a result row opens it today: a Para place its HintuanCard, a landmark its routes near here, an area its outline, a street its camera. Ticket 08 later points every one at the place card; ticket 06 adds routes, which open their cards.
- Until 06 lands, only today's kinds of pick are added; a route joins Recents with 06.

**Keys:** ↑↓ move through the recents as through results, Delete removes the one on, as the studio's recents do (`search-keys.ts`).

## Acceptance checks

- **Unit checks** in `tests/unit/recent-picks-test.mjs`:
  - put first;
  - no duplicates;
  - 8 at most;
  - a list that isn't JSON, or fails the schema, reads as none;
  - one whose hotspot is gone is dropped;
  - Clear removes the key.
- **Unit check** for the chips' lists (`tests/unit/search-chips-test.mjs`): each kind's members, nearest first, from the commuter or from the middle.
- **Stories:** recents with 0, 3 and 8 rows, a long name, the chips row, a chip picked.
- **e2e** (CI): pick a place, cancel, focus again: it is first in Recents; ✕ removes it; a reload keeps the list.
- Keyboard and screen reader as above; a ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/search/recent-picks.ts`, `use-recent-picks.ts`, `search-chips.tsx`, `search-chips.ts` (the pure lists), `before-typing.tsx`, and their stories.
- Changed: ticket 01's sheet head, to show `before-typing` when focused and empty; `tests/e2e/phone-test.mjs`.

## Notes

The privacy page (Launch v1 ticket 02) should say that recent searches stay on the phone.
