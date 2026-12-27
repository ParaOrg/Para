import type { LngLat } from '@/shared/utils/geo';

import { hotspotRing, type Hotspot, type HotspotLink } from './hotspots';
import type { ServedRoute } from './routes';
import { listedAlong } from './timeline';
import { wayPast } from '../geo/box-bound';
import { passesAlong } from '../geo/passes-along';

/*
 * Where a direction stops at the boxes its line passes, for what reads the
 * line rather than the links: a ride's cut, the Start and End, the map. A
 * box with a bound is a stop only going its way (ADR 0021). Whether a hintuan
 * is one, the links say, as the studio's save judged it (bound-rule.ts), so
 * the map and the list agree; the line says at which of its passes.
 */

/** A direction as a box asks of it: a saved one, or a line being drawn. */
export interface Rider {
  id: string;
  route: (ServedRoute & { headHotspotId?: string | null; tailHotspotId?: string | null }) | null;
}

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

/** Whether the box is the direction's own start or end, which take no notice of a bound. */
const isOwnEnd = ({ id }: Hotspot, { route }: Rider) =>
  id === route?.headHotspotId || id === route?.tailHotspotId;

/** Whether the direction is linked to the box; taken as so where the links were not read. */
const isLinked = ({ directionIds }: Hotspot, { id }: Rider) =>
  !directionIds || directionIds.includes(id);

/**
 * Whether the links say the direction goes past this box without stopping,
 * the box being bound the other way. They say it of hintuans, and of a loop's
 * terminals, linked by the line; any other terminal's are an editor's ticks,
 * which say nothing of the way a line goes (stopPasses asks the line).
 */
export function skipsBox(hotspot: Hotspot, v: Rider): boolean {
  if (isLinked(hotspot, v) || isOwnEnd(hotspot, v)) return false;
  return hotspot.kind === 'hintuan' || v.route?.isLoop === true;
}

/**
 * The passes of a box a direction stops at, in metres along `ride`, its line
 * in travel order: every pass, for a box with no bound; else those going the
 * box's way, or with none those that are unclear. A box it is linked to keeps
 * a pass whatever a thinned line reads.
 */
export function stopPasses(
  ride: readonly LngLat[],
  hotspot: Hotspot,
  v: Rider,
): { from: number; to: number }[] {
  if (skipsBox(hotspot, v)) return [];
  const passes = passesAlong(ride, hotspotRing(hotspot));
  const { bound } = hotspot;
  if (!bound || isOwnEnd(hotspot, v)) return passes;
  const riding = { sense: 1, isLoop: v.route?.isLoop === true } as const;
  const ways = passes.map((pass) => wayPast(ride, pass, bound, riding));
  for (const way of ['its-way', 'unclear'])
    if (ways.some((w) => w === way)) return passes.filter((_, i) => ways[i] === way);
  return isLinked(hotspot, v) ? passes : [];
}

/**
 * The boxes of `hotspots` the direction lists (listedAlong), each where a ride
 * to it ends, in metres along `ride`: the middle of the first pass it stops at.
 */
export function stopsOn<S extends Hotspot>(
  ride: readonly LngLat[],
  hotspots: readonly S[],
  v: Rider,
): { hotspot: S; metres: number }[] {
  return hotspots.flatMap((hotspot) => {
    if (!v.route || !listedAlong(hotspot, v.route)) return [];
    const [first] = stopPasses(ride, hotspot, v);
    return first ? [{ hotspot, metres: (first.from + first.to) / 2 }] : [];
  });
}
