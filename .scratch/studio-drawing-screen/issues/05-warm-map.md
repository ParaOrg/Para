# 05: The warm map, in the studio

Status: resolved (2026-12-25, #1677)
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

## Choices the design was silent on

Made while building, each for the owner to change. The names in brackets are the Figma primitives.

| Part | What Warm draws |
| --- | --- |
| Main roads | Motorway, trunk, primary and secondary are yellow. A tertiary road is a small street: white, `olive/6` edge |
| Main roads, zoomed out | The owner took the softer version. Up to zoom 13 a main road is `#fff7d9`, halfway between `amber/2` and `amber/3`, with no orange edge; from zoom 15 it is the table's `amber/3` with its `amber/6` edge. **Figma has no variable for `#fff7d9` yet**: in code it is `Paint/warm-road-soft` (`warm-colours.ts`). Where the map draws a road as one thin line, it is `amber/3` |
| Tunnels and underpasses | A main road's is `amber/2` under a dashed `amber/6` edge; a street's is land under a dashed `olive/7` edge |
| Bridges and flyovers | The road's own colour, `olive/7` edge; three levels up and more, `olive/8` |
| The map's own rail tracks | `olive/7` with land-coloured dashes, sidings and depots too, as thin as Monochrome's |
| Para's train lines at rest | An edge either side in the colour the line is lit in: from zoom 15, 1.5 px for LRT-1 and LRT-2 and up to 2.8 px for MRT-3, whose pale yellow is nearly the road's; up to zoom 13, 0.8 px at 55% strength, so the trains don't outweigh the other routes. A lit line looks as it does on every style |
| What lies over the train edge | Every route line and hotspot box, so it hides none of them. Where a jeep line runs beside the tracks (LRT-2 east of Cubao), it covers that side of the edge |
| MRT-3's own colour | Its resting pale stays as on every style, so close in it reads as gold lines around a pale one |
| Footpaths and footbridges | Dashed `olive/7` |
| Piers and residential areas | Land |
| Woods | The parks' `lime/3` |
| Rivers and creeks | The water's `sky/5` |
| Building edges, close in | `olive/6` |
| 3D buildings | The buildings' `olive/5` |
| Airports | Runways and aprons white, taxiways and runway edges a light olive gray: Monochrome's grays as light as they were, turned to olive's hue. The airport's name the same way |
| Borders | Dashed, Monochrome's gray turned to olive's hue |
| Schools and hospitals | No ground of their own, as on Monochrome: land. Their pins and names are Para's, unchanged |
| Sand and beaches | Not drawn, as on Monochrome: land |
| Ferry routes | The map's own are not drawn, as on Monochrome. Para's ferry routes keep their colour |
| City and town names | `mauve/11`, white halo |
| Place and landmark names | The area names' `mauve/9` |
| Water names | `sky/10`, white halo |
| House numbers | `mauve/8`, white halo |
| Opening on it | An editor's first visit after this change starts on the style their device kept from when the studio and the public map shared one, Warm if none was kept. Monochrome was never kept, being the default, so an editor who had picked it starts on Warm once. From then on the two pages keep a style each |
