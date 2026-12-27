import { convexHull } from '@/features/routes/geo/ring';
import { hotspotRing, type Hotspot } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

/** How far outside its boxes an area's outline runs, in metres. */
const MARGIN_M = 18;
/** Points round each corner: enough for the outline's bends to look round. */
const CORNER_POINTS = 16;
const METRES_PER_DEGREE = 111_320;

/**
 * One outline round all of an area's boxes, a little outside them and round at its corners: the
 * smallest shape with no dent that holds a circle about each box's every corner. Closed, as a
 * GeoJSON ring is; null with no box.
 */
export function areaRing(boxes: readonly Hotspot[]): LngLat[] | null {
  const corners = boxes.flatMap((box) => {
    const ring = hotspotRing(box);
    return ring.length > 0 ? ring : [box.point.coordinates];
  });
  if (corners.length === 0) return null;
  const [, latitude] = corners[0];
  const north = MARGIN_M / METRES_PER_DEGREE;
  const east = north / Math.cos((latitude * Math.PI) / 180);
  const around = corners.flatMap(([lng, lat]) =>
    Array.from({ length: CORNER_POINTS }, (_, i): LngLat => {
      const turn = (2 * Math.PI * i) / CORNER_POINTS;
      return [lng + east * Math.cos(turn), lat + north * Math.sin(turn)];
    }),
  );
  const hull = convexHull(around);
  return [...hull, hull[0]];
}
