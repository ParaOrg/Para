import { haversine, lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot, HotspotLink } from './hotspots';
import { travelLine } from './ride';
import { directionLine, isLoop, type Direction } from './routes';

/** How far a commuter walks, straight-line, to board and from where they get off (go-here README, question 1). */
export const ONE_RIDE_REACH_M = 600;
/** The reach the search widens to, once, when nothing is within `ONE_RIDE_REACH_M`. */
export const ONE_RIDE_WIDE_REACH_M = 1000;

/** What the search reads: the published index's directions, hotspots and links. */
export interface OneRideIndex {
  directions: readonly Direction[];
  hotspots: readonly Hotspot[];
  links: readonly HotspotLink[];
}

/** One way to get there on one ride: a direction, where to board it and where to get off. */
export interface OneRideOption {
  direction: Direction;
  boardAt: Hotspot;
  getOffAt: Hotspot;
  /** Straight-line metres from the start to `boardAt`. */
  walkToBoardM: number;
  /** Straight-line metres from `getOffAt` to the place. */
  walkFromStopM: number;
  totalWalkM: number;
  /** Metres along the direction's overview line, from `boardAt` to `getOffAt`. */
  rideM: number;
}

export interface OneRideResult {
  /** Best first: least total walk, then the shorter ride, then the direction's name. */
  options: OneRideOption[];
  reachM: number;
  /** True when nothing was within the first reach and the wider one found these options. */
  isWidened: boolean;
}

interface Pass {
  hotspot: Hotspot;
  toStartM: number;
  toPlaceM: number;
}

interface Pair {
  from: Pass;
  to: Pass;
  walkM: number;
  between: number;
}

/** A direction's best pair of hintuans: the least total walk, then the fewest hintuans between. */
function bestPair(passes: readonly Pass[], reachM: number, hasTip: boolean): Pair | null {
  let best: Pair | null = null;
  for (const [i, from] of passes.entries()) {
    if (from.toStartM > reachM) continue;
    for (const [j, to] of passes.entries()) {
      if (to.toPlaceM > reachM || to.hotspot.id === from.hotspot.id) continue;
      // A loop's order runs round its tip, so any later hintuan counts; a line's only those after.
      if (j < i && !hasTip) continue;
      const walkM = from.toStartM + to.toPlaceM;
      const between = (j - i + passes.length) % passes.length;
      if (!best || walkM < best.walkM || (walkM === best.walkM && between < best.between)) {
        best = { from, to, walkM, between };
      }
    }
  }
  return best;
}

/** The ride along the travel line: boarding's nearest place on it to the get-off's nearest after. */
function rideLengthM(line: readonly LngLat[], from: Hotspot, to: Hotspot, hasTip: boolean): number {
  const whole = lineLength(line);
  const boardM = metresAlong(line, from.point.coordinates);
  const onward = hasTip
    ? [...sliceLine(line, boardM, whole), ...sliceLine(line, 0, boardM)]
    : sliceLine(line, boardM, whole);
  return metresAlong(onward, to.point.coordinates);
}

function optionsWithin(
  start: LngLat,
  place: LngLat,
  index: OneRideIndex,
  reachM: number,
): OneRideOption[] {
  const hotspotOf = new Map(index.hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const linksOf = new Map<string, HotspotLink[]>();
  for (const link of index.links) {
    linksOf.set(link.directionId, [...(linksOf.get(link.directionId) ?? []), link]);
  }
  const options: OneRideOption[] = [];
  for (const direction of index.directions) {
    const line = travelLine(direction, index.hotspots);
    if (line.length < 2) continue;
    // The links run the way the line was drawn; a line drawn from its far end is turned round.
    const drawnStart = directionLine(direction)[0];
    const isTurned = line[0][0] !== drawnStart[0] || line[0][1] !== drawnStart[1];
    const passes = [...(linksOf.get(direction.id) ?? [])]
      .sort((a, b) => (isTurned ? b.sequence - a.sequence : a.sequence - b.sequence))
      .flatMap((link) => {
        const hotspot = hotspotOf.get(link.hotspotId);
        if (!hotspot) return [];
        const at = hotspot.point.coordinates;
        return [{ hotspot, toStartM: haversine(start, at), toPlaceM: haversine(place, at) }];
      });
    const hasTip = isLoop(direction);
    const pair = bestPair(passes, reachM, hasTip);
    if (!pair) continue;
    options.push({
      direction,
      boardAt: pair.from.hotspot,
      getOffAt: pair.to.hotspot,
      walkToBoardM: pair.from.toStartM,
      walkFromStopM: pair.to.toPlaceM,
      totalWalkM: pair.walkM,
      rideM: rideLengthM(line, pair.from.hotspot, pair.to.hotspot, hasTip),
    });
  }
  return options.sort(
    (a, b) =>
      a.totalWalkM - b.totalWalkM ||
      a.rideM - b.rideM ||
      (a.direction.name ?? '').localeCompare(b.direction.name ?? ''),
  );
}

/**
 * Every way to get from `start` to `place` on one ride (go-here ticket 01): the directions that
 * pass a hintuan within `reachM` of the start and, later along them, one within `reachM` of the
 * place. One option per direction, its pair with the least total walk. When nothing is within
 * reach the search runs again at 1 km and says so (`isWidened`). The fare over a ride is the trip
 * card's own, from `rideM` (or the full line's length, once it is read).
 */
export function oneRideOptions(
  start: LngLat,
  place: LngLat,
  index: OneRideIndex,
  reachM: number = ONE_RIDE_REACH_M,
): OneRideResult {
  const options = optionsWithin(start, place, index, reachM);
  if (options.length > 0 || reachM >= ONE_RIDE_WIDE_REACH_M) {
    return { options, reachM, isWidened: false };
  }
  const wider = optionsWithin(start, place, index, ONE_RIDE_WIDE_REACH_M);
  return { options: wider, reachM: ONE_RIDE_WIDE_REACH_M, isWidened: wider.length > 0 };
}
