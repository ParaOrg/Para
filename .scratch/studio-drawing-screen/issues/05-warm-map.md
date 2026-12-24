# 05: The warm map, in the studio

Status: claimed
Type: task
Blocked by: none

The owner asked for it on 2026-12-24, ahead of steps 2 to 4. Design: frames 5b (`5449:15654`) and 5c (`5449:15901`), and the sample map's Warm theme (`5440:2743`), file `MGPQFPjemLbzjNqAI5Ny4D`. The sample map's streets are made up; its colours are the design.

## What to build

A new map style for the studio, **Warm**, made as the other styles are: a dressing over the same tiles, its colours as tokens in the design system.

| Part | Fill | Edge |
| --- | --- | --- |
| Land | `color/olive/3` | |
| Buildings | `color/olive/5` | |
| Small streets | `color/white` | `color/olive/6` |
| Main roads | `color/amber/3` | `color/amber/6` |
| Water | `color/sky/5` | |
| Parks | `color/lime/3` | |
| Road names | `color/mauve/10` | white halo |
| Area names | `color/mauve/9` | white halo |
| Park names | `color/green/10` | white halo |

- It is in the studio's list of map styles with its own thumbnail, and it is what the studio opens on for an editor who has never picked one. A style an editor picked stays picked.
- The other styles stay in the list and look as they do.
- What the frames don't show (motorways, tunnels, bridges, rail, ferries, footpaths, schools and hospitals, sand, airports, 3D buildings, far-out zooms) follows the same palette; list each choice for the owner.

## What stays

- The commuter map and the contributor page: same styles, same default, no extra code or bytes. The Public map view in the studio shows what commuters see, so it does not open on Warm.
- Route lines, pins, hotspots and drafts keep their colours. The route colours in 5c are not part of this.
- No new package, host or tile. No migration.

## Acceptance checks

- Every route colour, the drawn blue line, the faint lines and the hotspot boxes and names are readable on it, by measured contrast, near and far. Yellow main roads must not be taken for a yellow route or train line (MRT-3 above all): show both together.
- Stories and unit tests as the other styles have; `npm run check` green, with the build guards showing nothing new on the public and contributor pages.
- Screenshots at street, district and city zoom, beside today's default, with a route, a draft and hotspots on them.
