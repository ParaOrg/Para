# 09: Remove the old search bar's `--search-drop`

Status: built by the PR "Remove --search-drop"
Type: task (refactor)
Blocked by: 01

## Why

`--search-drop` dropped the controls in a phone's top corners under the floating search bar. Ticket 01 takes the bar away and stops setting the variable (`sheet-top-under-search.ts` keeps only `--sheet-float-top`). After it every reader falls back to 0, so the variable does nothing. This ticket takes its readers out, as a change of its own with no behaviour change.

`--sheet-float-top` stays: on a wide map the cards still start under the field at the panel's top (ticket 01), and BottomSheet's `corner` and `dock` kinds keep reading it. `shared/ui/bottom-sheet.tsx` is not touched.

## What to build

Take out `--search-drop` and each comment that explains it:

- `src/features/routes/map/map-credits-dock.tsx`: `+var(--search-drop,0rem)` goes from the ⓘ's top.
- `src/app/public-map/map-view-corner.tsx`: `var(--search-drop,var(--update-drop,0rem))` becomes `var(--update-drop,0rem)`.
- `src/styles/map-frame.css`: the scale bar's `+ var(--search-drop, 0rem)` goes.
- `src/app/public-map/sheet-top-under-search.ts`: anything ticket 01 left about it (`CONTROLS_UNDER`, its comment).

No story sets `--search-drop`, so none changes.

## Acceptance checks

- `grep -r "search-drop" src` finds nothing. (`studio/maps/studio-search-drop.tsx` is a file name, not the variable; leave it.)
- **No behaviour change:** every reader read 0 after ticket 01, and reads nothing now.
- **The studio is unchanged.** It draws the ⓘ dock and the scale bar from the same files (`map-credits-dock.tsx`, `map-frame.css`) and never set the variable. `tests/e2e/studio-phone-test.mjs` and `studio-scale-test.mjs` stay green, and so does every studio story that draws a map's corners, on CI's Storybook run.
- **The public map is unchanged from ticket 01:** `tests/e2e/phone-test.mjs` and `scale-test.mjs` green (the ⓘ, the map-style pill, the scale bar under the ⓘ).
- CI green.

## Files likely touched

The four files above.
