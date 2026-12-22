import type { SearchRow } from './search-rows';
import type { Boundary } from './use-area-boundary';
import { pointInRing } from '../geo/ring';
import type { Hotspot } from '../model/hotspots';
import type { AreaOutlineGeometry } from '../published/area-file-schema';

/**
 * A picked city's or municipality's outline as the map has it: read when it is picked, and drawn
 * from the same file. Null for any other row, a barangay's too: none is read for it.
 */
export function outlineOf(row: SearchRow, boundary: Boundary | null): Boundary['outline'] | null {
  if (row.type !== 'area' || row.match.area.kind === 'barangay') return null;
  return boundary?.area.id === row.match.area.id ? boundary.outline : 'loading';
}

// Asked again on every render of the page while the card is open, and a city's outline is hundreds
// of points: worked out once for an outline and the map's list.
const insideOf = new WeakMap<
  AreaOutlineGeometry,
  { hotspots: readonly Hotspot[]; inside: readonly Hotspot[] }
>();

/** The hotspots inside an area's outline, in any of its pieces and in none of their holes. */
export function hotspotsInside(
  outline: AreaOutlineGeometry,
  hotspots: readonly Hotspot[],
): readonly Hotspot[] {
  const held = insideOf.get(outline);
  if (held?.hotspots === hotspots) return held.inside;
  const inside = hotspots.filter(({ point: { coordinates } }) =>
    outline.coordinates.some(
      ([edge, ...holes]) =>
        pointInRing(coordinates, edge) && !holes.some((hole) => pointInRing(coordinates, hole)),
    ),
  );
  insideOf.set(outline, { hotspots, inside });
  return inside;
}
