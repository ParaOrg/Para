import { boxCentre } from '@/features/routes/geo/box-centre';
import { signedArea2 } from '@/features/routes/geo/right-of-line';
import { pointInRing, polygonToRing, type Ring } from '@/features/routes/geo/ring';
import type { Hotspot } from '@/features/routes/model/hotspots';
import { bboxOf, M_PER_DEG, type LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';

/** What a tap reads of a hotspot: its box. */
export type TapHotspot = Pick<Hotspot, 'area'>;

/** The saved hotspots, read at the moment of a tap. */
export type ReadHotspots = () => readonly TapHotspot[];

/**
 * The widest box whose centre takes a tap, in metres across (acrossM). Past it, one centre is
 * too far from most of the taps in the box, and Snap's router takes a point to a road only
 * within SNAP_RADIUS_M (snap.ts), which a long box's centre can be beyond. TM. Kalaw's box, about
 * 593 m by 30 m, and Remedios's, about 422 m by 28 m, keep their taps where they land.
 */
export const MAX_CENTRED_M = 60;

/** How far a box reaches: the longer side of its bounding box, in metres. */
function acrossM(ring: Ring): number {
  const [w, s, e, n] = bboxOf(ring);
  const lngScale = Math.cos((((s + n) / 2) * Math.PI) / 180);
  return Math.max((e - w) * lngScale, n - s) * M_PER_DEG;
}

/**
 * Where a tap adds a point to a route's line: inside a hotspot's box up to MAX_CENTRED_M across,
 * a hintuan's or a terminal's, the box's centre (boxCentre: inside the box however it bends);
 * inside a longer box or outside every box, the tap itself. In Snap the router then takes the
 * centre to the road beside the box, as it takes any tap, when a road is within SNAP_RADIUS_M of
 * it; in Draw the line goes to the centre.
 *
 * Where such boxes overlap, the smallest holds the tap: a hintuan drawn inside a terminal keeps
 * its own centre, and the terminal takes every tap on the rest of its box. The nearest centre
 * would hand a long, thin hintuan's far end to the terminal around it.
 */
export function tapPoint(tap: LngLat, hotspots: readonly TapHotspot[]): LngLat {
  let holder: { ring: Ring; size: number } | null = null;
  for (const s of hotspots) {
    const ring = polygonToRing(s.area);
    if (!pointInRing(tap, ring) || acrossM(ring) > MAX_CENTRED_M) continue;
    const size = Math.abs(signedArea2(ring));
    if (!holder || size < holder.size) holder = { ring, size };
  }
  return holder ? boxCentre(holder.ring) : tap;
}

/** Where a tap on the map, or on the line, adds its point: tapPoint while drawing a route. */
export const placedAt = (
  refs: Pick<DrawRefs, 'area' | 'hotspots'>,
  { lng, lat }: { lng: number; lat: number },
): LngLat =>
  refs.area.current ? [lng, lat] : tapPoint([lng, lat], refs.hotspots.current?.() ?? []);
