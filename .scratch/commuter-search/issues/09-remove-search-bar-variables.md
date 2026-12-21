# 09: Remove the old search bar's CSS variables

Status: ready-for-agent
Type: task (refactor)
Blocked by: 01

## Why

Ticket 01 takes away the floating bar and `sheet-top-under-search.ts`, the one place that set `--sheet-float-top` and `--search-drop`. After it, every reader falls back to 0 and the variables do nothing. This ticket takes the readers out. It is a change of its own because it touches `shared/ui/bottom-sheet.tsx`, which the studio's sheets use too, and no behaviour may change for either page.

## What to build

Take out the two variables and every reader, with each comment that explains them:

- `src/shared/ui/bottom-sheet.tsx`: the `corner` and `dock` kinds' `top-[var(--sheet-float-top,0px)]` and `max-h-[calc(100%-var(--sheet-float-top,0px))]` become their value at 0 (top 0, full height). `FLOATS_AT`'s comment and the `floats` prop's doc lose the line about the page's search.
- `src/features/routes/map/map-credits-dock.tsx`: `+var(--search-drop,0rem)` goes.
- `src/app/public-map/map-view-corner.tsx`: `var(--search-drop,var(--update-drop,0rem))` becomes `var(--update-drop,0rem)`.
- `src/styles/map-frame.css`: the scale bar's `+ var(--search-drop, 0rem)` goes.
- The stories that set them:
  - `src/shared/ui/bottom-sheet.stories.tsx` (`underSearch`);
  - `src/features/routes/cards/timeline-route-detail-card.stories.tsx` (about line 373);
  - `src/app/public-map/explore-cards.stories.tsx` (about line 75).

  A story that only showed a sheet under the bar goes; one that shows something else keeps it without the variable.

`bottom-sheet.tsx` is 385 lines against a baseline of 394: it only shrinks here.

## Acceptance checks

- `grep -r "sheet-float-top\|search-drop" src` finds nothing.
- **The studio's sheets are unchanged:** every studio story that draws a `BottomSheet` (find them with `grep -rl BottomSheet src/features/studio src/app/studio`), checked on CI's Storybook run, and `tests/e2e/studio-phone-test.mjs` and `studio-scale-test.mjs` green.
- **The public map's are unchanged from ticket 01:** `tests/e2e/phone-test.mjs` and `scale-test.mjs` green (the scale bar under the ⓘ).
- CI green.

## Files likely touched

The seven files above.
