import { boxCentre } from '@/features/routes/geo/box-centre';
import { signedArea2 } from '@/features/routes/geo/right-of-line';
import { pointInRing, polygonToRing, type Ring } from '@/features/routes/geo/ring';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

/** What a tap reads of a hotspot: its box. */
export type TapHotspot = Pick<Hotspot, 'area'>;

/**
 * Where a tap adds a point to a route's line: inside a hotspot's box, a hintuan's or a
 * terminal's, the box's centre (boxCentre: inside the box however it bends); outside every box,
 * the tap itself. In Snap the router then takes the centre to the road beside the box, as it
 * takes any tap; in Draw the line goes to the centre.
 *
 * Where boxes overlap, the smallest holds the tap: a hintuan drawn inside a terminal keeps its
 * own centre, and the terminal takes every tap on the rest of its box. The nearest centre would
 * hand a long, thin hintuan's far end to the terminal around it.
 */
export function tapPoint(tap: LngLat, hotspots: readonly TapHotspot[]): LngLat {
  let holder: { ring: Ring; size: number } | null = null;
  for (const s of hotspots) {
    const ring = polygonToRing(s.area);
    if (!pointInRing(tap, ring)) continue;
    const size = Math.abs(signedArea2(ring));
    if (!holder || size < holder.size) holder = { ring, size };
  }
  return holder ? boxCentre(holder.ring) : tap;
}

/** What a tap reads of the drawing, through the refs its mutators keep current (draw-context.ts). */
interface TapRefs {
  /** Set while tracing a hotspot: its corners go where they are tapped. */
  area: { current: unknown };
  hotspots: { current: (() => readonly TapHotspot[]) | undefined };
}

/** Where a tap on the map, or on the line, adds its point: tapPoint while drawing a route. */
export const placedAt = (refs: TapRefs, { lng, lat }: { lng: number; lat: number }): LngLat =>
  refs.area.current ? [lng, lat] : tapPoint([lng, lat], refs.hotspots.current?.() ?? []);
