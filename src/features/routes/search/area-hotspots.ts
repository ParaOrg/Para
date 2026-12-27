import { bboxContains, bboxOf, pointToSegmentM, type LngLat } from '@/shared/utils/geo';

import type { SearchRow } from './search-rows';
import type { Boundary } from './use-area-boundary';
import { firstTouchIndex, pointInRing } from '../geo/ring';
import { hotspotRing, type Hotspot } from '../model/hotspots';
import { NEAR_HERE_M, type HotspotNearHere } from '../model/landmark-search';
import type { AreaOutlineGeometry } from '../published/area-file-schema';

/** A picked area's outline, read as it is picked (useAreaBoundary); null for any other row. */
export function outlineOf(row: SearchRow, boundary: Boundary | null): Boundary['outline'] | null {
  if (row.type !== 'area') return null;
  return boundary?.area.id === row.match.area.id ? boundary.outline : 'loading';
}

/** A hotspot by an area, and how far it is from the area's edge. */
type HotspotByArea = Pick<HotspotNearHere, 'hotspot' | 'distanceM'>;

/**
 * `find`, its answer kept for an outline and the map's list: it is asked again on every render of
 * the page while the card is open, and a city's outline is hundreds of points.
 */
function keptByOutline<T>(
  find: (outline: AreaOutlineGeometry, hotspots: readonly Hotspot[]) => T,
): typeof find {
  const kept = new WeakMap<AreaOutlineGeometry, { hotspots: readonly Hotspot[]; found: T }>();
  return (outline, hotspots) => {
    const held = kept.get(outline);
    if (held?.hotspots === hotspots) return held.found;
    const found = find(outline, hotspots);
    kept.set(outline, { hotspots, found });
    return found;
  };
}

/** The hotspots inside an area's outline, in any of its pieces and in none of their holes. */
export const hotspotsInside = keptByOutline((outline, hotspots): readonly Hotspot[] =>
  hotspots.filter(({ point: { coordinates } }) =>
    outline.coordinates.some(
      ([edge, ...holes]) =>
        pointInRing(coordinates, edge) && !holes.some((hole) => pointInRing(coordinates, hole)),
    ),
  ),
);

/** Metres to the ring's own line, from either side of it: a hole's edge is an edge too. */
function metresToEdge(point: LngLat, ring: readonly LngLat[]): number {
  let nearest = Infinity;
  for (let i = 1; i < ring.length; i++)
    nearest = Math.min(nearest, pointToSegmentM(point, ring[i - 1], ring[i]));
  return nearest;
}

/**
 * The hotspots within NEAR_HERE_M of an area's edge, nearest first, for an area with none inside.
 * One whose own box the edge crosses is partly in the area, so it is at no distance.
 */
export const hotspotsNearEdge = keptByOutline((outline, hotspots): readonly HotspotByArea[] => {
  const edges = outline.coordinates
    .flat()
    .map((ring) => ({ ring, box: bboxOf(ring, NEAR_HERE_M) }));
  const near: HotspotByArea[] = [];
  for (const hotspot of hotspots) {
    const at = hotspot.point.coordinates;
    const own = hotspotRing(hotspot);
    const distances = edges.map(({ ring, box }) => {
      if (firstTouchIndex(ring, own) >= 0) return 0;
      return bboxContains(box, at) ? metresToEdge(at, ring) : Infinity;
    });
    const distanceM = Math.min(...distances);
    if (distanceM <= NEAR_HERE_M) near.push({ hotspot, distanceM });
  }
  return near.sort(
    (a, b) => a.distanceM - b.distanceM || a.hotspot.name.localeCompare(b.hotspot.name),
  );
});
