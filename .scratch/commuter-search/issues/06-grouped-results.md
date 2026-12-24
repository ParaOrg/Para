# 06: Grouped results

Status: built by the pull request for branch claude/commuter-search-06-grouped
Type: task
Blocked by: 01, 02, 03, 04, 05. Open questions 1 and 2 in `../README.md`, recommended answer approved by the owner, 2026-12-22.
Design: frames 3 and 12 (Figma `5385:2707`); the studio's `SearchResultRow` and `SearchGroupHeader` (moved by 02), `KeyHints` on a wide map.

## What to build

**The groups,** in this order (frame 3):

| Group | What it holds |
| --- | --- |
| Routes | ticket 04's matches |
| Hintuans & stations | Para's own places: terminals, hintuans, stations (`SearchRow` `place`) |
| Places | the landmark file's landmarks that are not a barangay or a street, OpenStreetMap stations included, a landmark that is a Para place left out as today (`paraPlaceNames`) |
| Areas & streets | the area index's areas, the landmark file's barangays and streets, and the street files' streets (`spots`) |

- The grouping is a pure function in `routes/search/commuter-groups.ts`: rows in, groups out, each with its total before the cut. It is commuter-only; the studio keeps its own groups (`search-groups.ts`).
- **Up to 3 rows a group,** then "View all (N)" on the group's heading when it found more. Ask `useSearchRows` for longer lists (its `limits`, as the studio does) so N is the real count up to 40.
- **View all (N)** shows that group alone, up to 40 rows, with "‹" back to all groups and the text kept (open question 2's recommended answer).
- **A group with no rows** has no heading.

**A row** (the moved `SearchResultRow`):
- The 24 icon: the vehicle icon for a route; Terminal, Hintuan or the station placeholder for Para's; the Maki or placeholder icon of a landmark's kind; barangay and street placeholders.
- The name, with the typed letters bold (`nameParts`).
- Under it, "kind · area" from ticket 05, with the typed letters bold there too.
- A route row says "Jeep · 2 directions" (ticket 04).

**The credit:** "Places, areas and streets © OpenStreetMap contributors", once, under the last group that comes from OpenStreetMap, while any such row is listed. It replaces today's per-source credit lines on the commuter's list. The studio's `SearchSourceNotes` stays as it is.

**A pick:**
- A route opens its cards with "‹ Results" (ticket 04).
- Every other row opens the place card (ticket 08). Until 08 lands, today's behaviour: a Para place opens its HintuanCard, a landmark its routes near here.
- Each pick joins Recents (ticket 03).

**Keys and screen reader:**
- One listbox, a `role="group"` per group labelled by its heading.
- ↑↓ move through the rows across groups and skip the headings; ↵ opens; "View all" is a button reached by Tab.
- The live region says the count, and each row's group and place in it ("Routes, 1 of 4").
- **Wide map:** the key hints at the panel's bottom (frame 12). The keyboard drops when the list scrolls on a phone (blur on scroll start).

**What goes:** `place-search-results.tsx` and `search-row-content.tsx` on the commuter's side, once nothing imports them.

## Acceptance checks

- **Unit checks** in `tests/unit/commuter-groups-test.mjs`:
  - each row to its group;
  - the order;
  - 3 a group and the totals;
  - an empty group dropped;
  - a landmark that is a Para place left out;
  - an OpenStreetMap station in Places.
- **Stories:**
  - "cubao" with all four groups;
  - one group only;
  - View all;
  - a long name;
  - bold in the area words;
  - the wide panel with key hints.
- **e2e** (CI), in `tests/e2e/phone-test.mjs`:
  - typing shows the groups in order;
  - View all and back;
  - a route row opens its cards, and "‹ Results" returns with the text kept;
  - arrows skip the headings.
- `studio-search` stories and `tests/unit/studio-*-test.mjs` unchanged and green.
- The build's guards (CI); a ds-reviewer PASS; CI green.

## Files likely touched

- New: `src/features/routes/search/commuter-groups.ts`, `commuter-results.tsx`, `commuter-result-group.tsx`, their stories.
- Changed: `use-place-search.ts` (or a commuter-only hook beside it), and ticket 01's sheet head.
- Removed: `src/features/routes/search/place-search-results.tsx`, `search-row-content.tsx`.
- `tests/e2e/phone-test.mjs`.

## Notes

- `use-place-search.ts` is at its 162-line baseline: the grouped state goes in a new hook, not into it.
- Keep each file under 150 lines.
