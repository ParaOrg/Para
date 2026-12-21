import { sliceLine, type LngLat } from '@/shared/utils/geo';

import { keptRule, type KeptRule } from './beside-kept';
import type { BesideReader } from './beside-slot';
import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { keptPass } from './published-pass';
import {
  directionEndHotspots,
  directionLine,
  isLoop,
  type Direction,
  type ServedRoute,
} from './routes';
import { metresOf, pointAlong } from '../geo/passes-along';

/*
 * Where a page's beside stops (ADR 0013) come from: the line files (published-
 * pass.ts), and on a page that works them out itself, the rule (stops-along.ts).
 * A chunk of its own, never in the code a page opens with: the studio loads it
 * at its start, the public page with a trip's timeline (beside-slot.ts).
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

/** A beside stop a line file brought: its box, its stretch, and where that lies along the file's line. */
interface PublishedBeside {
  id: string;
  from: number;
  to: number;
  stretch: LngLat[];
}

/**
 * The beside stops the line file brought with this very line: the file lists
 * the boxes (`beside`), and their stretches come last in `pass`, one each, in
 * that order. None when the line brought none.
 */
export function publishedBeside(v: Direction): PublishedBeside[] {
  const kept = keptPass(v);
  if (!kept) return [];
  const first = kept.pass.length - kept.beside.length;
  return kept.beside.map((b, i) => ({ ...b, stretch: kept.pass[first + i] }));
}

/** A direction's beside stretches by `rule`, on its own line as drawn. */
export function besideStretchesBy(
  rule: KeptRule,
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

/**
 * A page's beside stops' reader: the line files', and with `given` (the
 * studio's rule) the rule's where no file says them, each answer kept
 * (beside-kept.ts). Its dots are each box of a
 * place (every place, when null) a ride's line stops at beside it, at the
 * middle of the stretch level with the box, in metres along the ride,
 * travelLine's: the direction's own line, or that line turned round. A file
 * says them in metres along the very line it brought, so a line that runs up
 * a spur and back is cut where the publish placed it.
 */
export function besideReader(given: BesideRule | null): BesideReader {
  const rule = given && keptRule(given);
  const dots: BesideReader['dots'] = (v, ride, hotspots, place) => {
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
    if (published.length > 0 || !rule)
      return published.map(({ id, from, to }) => {
        const middle = (from + to) / 2;
        return dot(id, isTurned ? lineM - middle : middle);
      });
    // The ride is the travel line, so its first point is where the direction leaves.
    return rule(ride, hotspots, v.route, travelEndsOf(v, hotspots))
      .filter((b) => ofPlace(b.hotspot.id))
      .map((b) => dot(b.hotspot.id, (b.from + b.to) / 2));
  };
  return {
    stretches: (v, hotspots) => (rule ? besideStretchesBy(rule, v, hotspots) : []),
    dots,
    metres: (line, hotspots, route, ends, hotspotId) => {
      const box = hotspots.find((s) => s.id === hotspotId);
      if (!box || !rule) return null;
      const middles = rule(line, hotspots, route, ends)
        .filter((b) => placeKey(b.hotspot) === placeKey(box))
        .map((b) => (b.from + b.to) / 2);
      return middles.length ? Math.max(...middles) : null;
    },
  };
}
