import type { Bound } from '@/features/routes/geo/box-bound';
import { boxCentre } from '@/features/routes/geo/box-centre';
import { distanceToRingM, type Ring } from '@/features/routes/geo/ring';
import { haversine, M_PER_DEG, type LngLat } from '@/shared/utils/geo';

import {
  boundsOffered,
  type DrawnEntryPoint,
  type StationEntryPoints,
} from './station-entry-points';

/**
 * Where an entry point stands beside its station, and what looks wrong with a station's entry
 * points, pure. A warning never blocks a save; only a spot too far from the box is refused.
 */

/** Past this many metres from the box's edge, an entry point is asked about. */
const FAR_M = 150;
/** Past this many, a spot is refused. */
export const TOO_FAR_M = 400;
/** Two entry points of one bound closer than this are likely one, placed twice. */
const SAME_SPOT_M = 5;

const COMPASS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;

export interface FromMiddle {
  metres: number;
  way: (typeof COMPASS)[number];
}

/** How far the spot is from the middle of the box, and which way. */
export function fromMiddle(at: LngLat, ring: Ring): FromMiddle {
  const middle = boxCentre(ring);
  const north = at[1] - middle[1];
  const east = (at[0] - middle[0]) * Math.cos((middle[1] * Math.PI) / 180);
  const eighth = Math.round((Math.atan2(east, north) * 4) / Math.PI);
  return { metres: Math.round(haversine(middle, at)), way: COMPASS[(eighth + 8) % 8] };
}

/** The spot moved by metres east and north. */
export function movedBy([lng, lat]: LngLat, east: number, north: number): LngLat {
  const eastPerDegree = M_PER_DEG * Math.cos((lat * Math.PI) / 180);
  return [lng + east / eastPerDegree, lat + north / M_PER_DEG];
}

/**
 * Metres from the box when the spot is too far to take, rounded up so as never to read as the
 * limit itself, else null. One already too far, as after
 * its box was made smaller, may still come nearer.
 */
export function refusedAt(at: LngLat, ring: Ring, from?: LngLat): number | null {
  const metres = distanceToRingM(at, ring);
  if (metres <= TOO_FAR_M || (from && metres < distanceToRingM(from, ring))) return null;
  return Math.ceil(metres);
}

/** What looks wrong with one entry point. */
export interface EntryPointWarnings {
  /** Metres from the box, when that is far. */
  far: number | null;
  /** Metres to an earlier one of the same bound, when they are all but one spot. */
  near: number | null;
}

/** What looks wrong with a station's entry points: each one's by its id, and the bounds with none. */
export interface StationWarnings {
  byId: Map<string, EntryPointWarnings>;
  missing: Bound[];
  count: number;
}

function nearestEarlier(point: DrawnEntryPoint, earlier: readonly DrawnEntryPoint[]) {
  const away = earlier
    .filter(({ bound }) => bound === point.bound)
    .map(({ at }) => haversine(at, point.at));
  const metres = Math.min(...away);
  return metres < SAME_SPOT_M ? Math.round(metres) : null;
}

export function stationWarnings({ line, points }: StationEntryPoints, ring: Ring): StationWarnings {
  const byId = new Map<string, EntryPointWarnings>();
  points.forEach((point, i) => {
    const metres = distanceToRingM(point.at, ring);
    const far = metres > FAR_M ? Math.round(metres) : null;
    byId.set(point.id, { far, near: nearestEarlier(point, points.slice(0, i)) });
  });
  // One for both ways serves every bound. With no entry point yet, the panel says only that.
  const isEverySaid = points.length === 0 || points.some(({ bound }) => bound === 'Both');
  const missing = isEverySaid
    ? []
    : boundsOffered(line)
        .filter((bound) => bound !== 'Both')
        .filter((bound) => !points.some((point) => point.bound === bound));
  const own = [...byId.values()].flatMap(({ far, near }) => [far, near]);
  return {
    byId,
    missing,
    count: missing.length + own.filter((metres) => metres !== null).length,
  };
}
