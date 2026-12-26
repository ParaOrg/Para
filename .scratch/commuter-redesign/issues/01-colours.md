# 01: The colours, light and dark

Status: resolved

Figma: the "Commuter color" collection of `0U3mSMkDgwYQTWS7V2dpGw`, in its Para theme.

## What changes

- `commuter-colours.css`: each colour with its light and dark value, as `--commuter-…` and a utility (`bg-commuter-surface-page`). Dark is what an element marked `data-appearance="dark"` holds. Nothing on the site is marked, so no page looks different.
- The groups the studio's design has under the same names (surface, action, status, text, icon, border) are in `para-colours.css` as `--para-…`, one list for both apps.
- The 15-step primitives they alias that `tokens.css` lacked.
- A gallery page, `DesignSystem/Foundation/CommuterColours`, light beside dark.
- A unit test: both values exist and resolve, every colour is a utility, and words are at least 4.5 to 1 on their ground.

## Left for later steps

- Figma's `map`, `route` and `hotspot` groups. MapLibre paints them from hex (`map-colours.ts`), so they come with the map's own steps (4 and 11).
- The switch itself, and "Same as phone": step 11.
- The Sampaguita and Barya themes.

## Weight

The public page's stylesheet grows by about 1.6 kB gzipped.
