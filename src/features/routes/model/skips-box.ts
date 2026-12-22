import type { Hotspot, HotspotLink } from './hotspots';
import type { Direction } from './routes';

/*
 * Which directions a box with a bound is no stop of (ADR 0021), read off the
 * links. The studio's save judged each direction's way when it wrote them
 * (bound-rule.ts), so a reader that walks the line asks here and never
 * judges it again.
 */

/** The hotspots, each with a bound told which directions stop at it. The very same list when none has a bound. */
export function withDirections<S extends Hotspot>(
  hotspots: S[],
  links: readonly HotspotLink[],
): S[] {
  const linked = new Map<string, string[]>();
  for (const s of hotspots) if (s.bound) linked.set(s.id, []);
  if (linked.size === 0) return hotspots;
  for (const l of links) linked.get(l.hotspotId)?.push(l.directionId);
  return hotspots.map((s) => {
    const directionIds = linked.get(s.id);
    return directionIds ? { ...s, directionIds } : s;
  });
}

/**
 * Whether the direction goes past this box without stopping, the box being
 * bound the other way. Never its own start or end, and never a box whose
 * links were not read: one stop too many is seen sooner than one missing.
 */
export function skipsBox(hotspot: Hotspot, v: Direction): boolean {
  const { id, directionIds } = hotspot;
  if (!directionIds || directionIds.includes(v.id)) return false;
  return id !== v.route?.headHotspotId && id !== v.route?.tailHotspotId;
}
