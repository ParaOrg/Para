import type { LngLat, Segment } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import type { Pixel } from './draw-gestures';
import { CLOSING } from './draw-layers';

/**
 * How far, in pixels, the drawing's own point may be from the cursor and still be the one the map
 * says is there: the dot's radius with its ring (8.5), with a little slop. Kept tight so a stale
 * index can't land on another corner close by.
 */
export const DRAWN_POINT_REACH_PX = 14;

/** The same for a stretch: the hit line's half width (11), with room for a pen's slop. */
export const DRAWN_REACH_PX = 24;

type Project = (c: LngLat) => Pixel;

const distancePx = (a: Pixel, b: Pixel): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Pixels from `p` to the segment a–b. */
function toSegmentPx(p: Pixel, a: Pixel, b: Pixel): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return distancePx(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/**
 * The drawing's point under the cursor, from the index the map drew it with, or null. The map draws
 * a change a frame or more after it is made, so just after an undo or a delete it can still show a
 * point that is gone, or one whose index has moved: the index counts only when the drawing has a
 * point there now, near the cursor.
 */
export function livePointIndex(
  drawnIndex: unknown,
  points: readonly LngLat[],
  at: Pixel,
  project: Project,
): number | null {
  if (typeof drawnIndex !== 'number' || !Number.isInteger(drawnIndex)) return null;
  const point = points[drawnIndex];
  if (!point) return null;
  return distancePx(project(point), at) <= DRAWN_POINT_REACH_PX ? drawnIndex : null;
}

/**
 * The drawing's stretch under the cursor, from the index the map drew it with, or null: as
 * livePointIndex, for a stretch, its line near the cursor now. CLOSING, a hotspot's closing edge
 * from its last corner back to its first, counts only for an outline of three corners or more.
 */
export function liveGapIndex(
  drawnIndex: unknown,
  points: readonly LngLat[],
  segments: readonly Segment[],
  isArea: boolean,
  at: Pixel,
  project: Project,
): number | null {
  if (typeof drawnIndex !== 'number' || !Number.isInteger(drawnIndex)) return null;
  if (drawnIndex === CLOSING) {
    const [first, last] = [points[0], points.at(-1)];
    if (!isArea || points.length < 3 || !first || !last) return null;
    return toSegmentPx(at, project(last), project(first)) <= DRAWN_REACH_PX ? CLOSING : null;
  }
  const from = points[drawnIndex];
  const to = points[drawnIndex + 1];
  if (!from || !to) return null;
  const drawn = segments[drawnIndex]?.coordinates;
  const line = (drawn && drawn.length > 1 ? drawn : [from, to]).map(project);
  const nearest = Math.min(...line.slice(1).map((b, i) => toSegmentPx(at, line[i], b)));
  return nearest <= DRAWN_REACH_PX ? drawnIndex : null;
}

/** What the two lookups below read: the map that drew the drawing, and the drawing as it is now. */
interface Drawing {
  map: { project: (c: LngLat) => Pixel };
  refs: Pick<DrawRefs, 'points' | 'segments' | 'area'>;
}
/** A feature the map drew under the cursor, if any. */
type Drawn = { properties?: Record<string, unknown> | null } | undefined;

/** livePointIndex for a feature the map drew under the cursor. */
export const drawnPoint = ({ map, refs }: Drawing, at: Pixel, drawn: Drawn): number | null =>
  livePointIndex(drawn?.properties?.index, refs.points.current, at, (c) => map.project(c));

/** liveGapIndex for a feature the map drew under the cursor. */
export const drawnGap = ({ map, refs }: Drawing, at: Pixel, drawn: Drawn): number | null =>
  liveGapIndex(
    drawn?.properties?.index,
    refs.points.current,
    refs.segments.current,
    !!refs.area.current,
    at,
    (c) => map.project(c),
  );
