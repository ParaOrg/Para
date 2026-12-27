# 07: Search states: loading, failed, no match, location off

Status: built by the pull request for branch claude/commuter-search-07-states
Type: task
Blocked by: 06
Design: frames 4a, 4b and 5 (Figma `5385:2707`); the parts `SkeletonRow` and `LocationOffNotice`.

## What to build

**Loading** (frame 4b):
- Para's own groups (Routes, Hintuans & stations) show at once: they come from the published map already on the phone.
- While the landmark file, the area index or a street file is on its way, the OpenStreetMap part shows 3 `SkeletonRow`s under one heading. Then the real groups take their place, each under its own heading.
- The list is `aria-busy` while any source loads.

**Failed:**
- A source that failed shows "Places couldn’t load. Check your connection." with Try again, in place of the skeletons.
- Try again asks for every failed source again (`landmarks.retry`, the areas' and streets' own).
- Para's groups stay. The live region says it once.

**No match** (frame 4a):
- Only when every source has answered and nothing matched.
- "No place called “xyz” yet", with what was typed, trimmed.
- One hint line: "Check the spelling, or try a nearby landmark, a hintuan, or a route’s signboard like “Cubao – Divisoria”."
- The chips (ticket 03) stay under it.
- The live region, polite, says "No place called xyz yet."

**Location off** (frame 5):
- With location off, a white pill under the field: "Location is off. Search still works. Turn on".
- Turn on asks for location as the locate button does (the locator's own request, then the browser's prompt).
- The pill goes when location is on or the commuter types. It shows once a visit, held in memory and never stored.
- It never blocks the field or the results; the chips search near the middle in sight meanwhile.

## Acceptance checks

- **Stories:**
  - loading with Para's groups shown;
  - failed;
  - no match;
  - location off before typing;
  - location off while typing (no pill).
- **Unit check** for when the list counts as empty, waiting for every source (`tests/unit/commuter-groups-test.mjs` or its own).
- **e2e** (CI):
  - with the landmark file held back, the skeletons show and then the groups;
  - with it failing, the line and Try again;
  - "xyz" shows the no-match state with the chips;
  - with location denied, the pill shows and goes on typing.
- Screen reader: `aria-busy` while loading, the live region's sentences. A ds-reviewer PASS; CI green.

## Files likely touched

New: `src/features/routes/search/skeleton-rows.tsx`, `search-failed-line.tsx`, `no-match.tsx`, `location-off-pill.tsx`, their stories. Changed: ticket 06's results; `tests/e2e/phone-test.mjs`.
