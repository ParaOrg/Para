import { sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { publishedBeside } from './published-pass';
import {
  directionEndHotspots,
  directionLine,
  isLoop,
  type Direction,
  type ServedRoute,
} from './routes';
import { metresOf, pointAlong } from '../geo/passes-along';

/*
 * Where the beside stops (ADR 0013) come from in code every page opens with. The
 * public page works none out: each line file lists them (published-pass.ts). The
 * rule (stops-along.ts) is registered by the pages that do, the studio at its
 * start, so its code stays out of the public page's opening bundle.
 */

/** A direction's own ends in travel order: the box it leaves from and the one it goes to. */
export interface TravelEnds {
  from: Hotspot | undefined;
  to: Hotspot | undefined;
}

/** A direction's own ends in travel order, from these hotspots; none on a loop. */
export function travelEndsOf(v: Direction, hotspots: readonly Hotspot[]): TravelEnds | undefined {
  if (isLoop(v)) return undefined;
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const find = (id: string | null) => hotspots.find((s) => s.id === id);
  return { from: find(fromHotspot), to: find(toHotspot) };
}

/** A box a line stops at beside it, and the stretch level with the box, in metres along the line as given. */
export interface BesideStop {
  hotspot: Hotspot;
  from: number;
  to: number;
}

/** Where a ride may end beside a box: the box, the point on the line level with it, and how far in. */
export interface BesideDot {
  hotspotId: string;
  at: LngLat;
  metres: number;
}

/** A beside stop's box and the stretch of line level with it, what the map paints green, with where it lies along the line. */
export interface BesideStretch extends BesideStop {
  stretch: LngLat[];
}

/** The beside rule, as stops-along.ts works it out: the beside stops of a line. */
export type BesideRule = (
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
) => BesideStop[];

let registered: BesideRule | null = null;

/** Lets this page work beside stops out itself, where no line file says them: the studio's start. Null takes it back. */
export function registerBesideRule(rule: BesideRule | null): void {
  registered = rule;
}

/** A direction's beside stretches by `rule`, on its own line as drawn. */
export function besideStretchesBy(
  rule: BesideRule,
  v: Direction,
  hotspots: readonly Hotspot[],
): BesideStretch[] {
  const line = directionLine(v);
  if (!v.route || line.length < 2) return [];
  return rule(line, hotspots, v.route, travelEndsOf(v, hotspots)).map(({ hotspot, from, to }) => ({
    hotspot,
    from,
    to,
    stretch: sliceLine(line, from, to),
  }));
}

/** A direction's beside stretches by the rule this page registered, none without one. */
export function besideStretchesOf(v: Direction, hotspots: readonly Hotspot[]): BesideStretch[] {
  return registered ? besideStretchesBy(registered, v, hotspots) : [];
}

/**
 * How far along `line`, in travel order, the line stops beside a box of
 * `place`: the middle of the stretch level with the last such box, by the
 * registered rule. Null on a page without the rule, or with no such stop.
 */
export function besideMetres(
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
  route: ServedRoute,
  ends: TravelEnds,
  place: string,
): number | null {
  const stops = registered?.(line, hotspots, route, ends) ?? [];
  const middles = stops
    .filter((b) => placeKey(b.hotspot) === place)
    .map((b) => (b.from + b.to) / 2);
  return middles.length ? Math.max(...middles) : null;
}

/**
 * The dots of a ride's beside stops: each box of `place` (every place, when
 * null) the line stops at beside it, at the middle of the stretch level with
 * the box, in metres along `ride`, travelLine's: the direction's own line, or
 * that line turned round. Where the line file says them, as it says them —
 * metres along the very line it brought, so a line that runs up a spur and
 * back is cut where the publish placed it — else by the registered rule.
 * What rideCut cuts at when the 5 m rule gives it none.
 */
export function besideDots(
  v: Direction,
  ride: readonly LngLat[],
  hotspots: readonly Hotspot[],
  place: string | null,
): BesideDot[] {
  if (!v.route || ride.length < 2) return [];
  const along = metresOf(ride);
  const lineM = along[along.length - 1];
  const isTurned = ride !== directionLine(v);
  const ofPlace = (id: string) => {
    const box = hotspots.find((s) => s.id === id);
    return !!box && (place === null || placeKey(box) === place);
  };
  const dot = (hotspotId: string, metres: number) => ({
    hotspotId,
    at: pointAlong(ride, along, metres),
    metres,
  });
  const published = publishedBeside(v).filter((b) => ofPlace(b.id));
  if (published.length > 0 || !registered)
    return published.map(({ id, from, to }) => {
      const middle = (from + to) / 2;
      return dot(id, isTurned ? lineM - middle : middle);
    });
  // The ride is the travel line, so its first point is where the direction leaves.
  const stops = registered(ride, hotspots, v.route, travelEndsOf(v, hotspots));
  return stops
    .filter((b) => ofPlace(b.hotspot.id))
    .map((b) => dot(b.hotspot.id, (b.from + b.to) / 2));
}
