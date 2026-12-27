import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isClosedLine, type DirectionRow, type RouteRow } from '@/features/routes/model/routes';
import { drawnFromTheEnd } from '@/features/routes/model/timeline';
import { haversine, type LngLat } from '@/shared/utils/geo';

import { guessEnds } from './end-guess';
import type { Place } from './places';
import type { PickedEnds } from '../drawing/use-picked-ends';

/**
 * Where the drawn line starts and ends, as its jeeps run it: the places a save writes, and whether
 * the line has reached them. One reading for the points list and the marks on the map, so the two
 * never disagree. Pure, so tests/unit/line-ends-test.mjs can hold it.
 */

/** A drawn end this close to a hotspot stands at it. */
export const AT_PLACE_M = 150;

export interface LineEnd {
  /** The box the save writes at this end, by id; '' for none yet. */
  boxId: string;
  box: HotspotRow | undefined;
  /**
   * The place is this end's for certain: the route's own, picked by hand, or right there. A guess
   * from far off is still what a save would write, and is shown as one still to be settled.
   */
  isSettled: boolean;
  /** The route's own place, or one picked by hand: no longer a likely one, however near. */
  isChosen: boolean;
  /** The line's point at this end, once there is one. */
  at: LngLat | undefined;
}

export interface LineEnds {
  start: LineEnd;
  end: LineEnd;
  /** The line's last point stands where it ends: it is B, not one more point on the way. */
  isEndReached: boolean;
  /** The jeeps leave from the route's tail (its Destination): this is the way back. */
  isFromTail: boolean;
  /** The points were drawn from where the jeeps arrive, so they are read the other way round. */
  isBackward: boolean;
}

interface LineEndsInput {
  places: Place[];
  hotspots: HotspotRow[];
  directions: DirectionRow[];
  /** The drawing's points. */
  line: LngLat[];
  /** The places picked by hand, by the line's own start and end. */
  picked: PickedEnds;
  /** The route the line is for, when it exists already: it says the ends. */
  route: RouteRow | null;
  /** Which way round that route's direction runs. */
  isReversed: boolean;
  /** An existing direction is edited: its line reaches both its ends already. */
  isEdit: boolean;
  /** The line was laid out whole (useRouteStarts): its last point is where it ends. */
  isWhole: boolean;
  /** The line is an ikot's (isIkotLine): it goes round, and has no end to reach. */
  isLoop: boolean;
}

/**
 * Whether the line is an ikot's: what its route is, once there is one, as a route is made an ikot
 * or not and stays so (0021). A new line is one while it closes, until the editor ticks or
 * unticks it.
 */
export const isIkotLine = (
  route: RouteRow | null,
  picked: boolean | null,
  line: readonly LngLat[],
): boolean => (route ? route.isLoop === true : (picked ?? isClosedLine(line)));

const isNear = (box: HotspotRow | undefined, at: LngLat | undefined): boolean =>
  !!box && !!at && haversine(box.point.coordinates, at) <= AT_PLACE_M;

const isSamePoint = (a: LngLat, b: LngLat): boolean => a[0] === b[0] && a[1] === b[1];

export function lineEnds({
  places,
  hotspots,
  directions,
  line,
  picked,
  route,
  isReversed,
  isEdit,
  isWhole,
  isLoop,
}: LineEndsInput): LineEnds {
  const boxOf = (id: string | null) => (id ? hotspots.find((s) => s.id === id) : undefined);
  const own = route && {
    start: (isReversed ? route.tailHotspotId : route.headHotspotId) ?? '',
    end: (isReversed ? route.headHotspotId : route.tailHotspotId) ?? '',
  };
  // A route that exists says its ends, so nothing is guessed for it.
  const {
    start: startId,
    end: endId,
    isWayBack,
  } = own
    ? { start: picked.start ?? own.start, end: picked.end ?? own.end, isWayBack: isReversed }
    : guessEnds(places, hotspots, line, directions, picked);

  const first = line.at(0);
  const last = line.length > 1 ? line.at(-1) : undefined;
  // Read off the route's stored ends, not the ones just picked: picking another place renames an
  // end and never turns the line round.
  const [ownStart, ownEnd] = [boxOf(own?.start ?? null), boxOf(own?.end ?? null)];
  const isBackward =
    !isLoop &&
    !!first &&
    !!last &&
    !isSamePoint(first, last) &&
    !!ownStart &&
    !!ownEnd &&
    drawnFromTheEnd(first, ownStart, ownEnd);
  const [startAt, endAt] = isBackward ? [last, first] : [first, last];

  const start = { boxId: startId, box: boxOf(startId), at: startAt };
  const end = { boxId: endId, box: boxOf(endId), at: endAt };
  const isEndNear = isNear(end.box, endAt);
  const [isStartChosen, isEndChosen] = [!!own || !!picked.start, !!own || !!picked.end];
  return {
    start: {
      ...start,
      isChosen: isStartChosen,
      isSettled: !!startId && (isStartChosen || isNear(start.box, startAt)),
    },
    end: { ...end, isChosen: isEndChosen, isSettled: !!endId && (isEndChosen || isEndNear) },
    isEndReached: !isLoop && !!endAt && (isEdit || isWhole || !!picked.end || isEndNear),
    isFromTail: isWayBack,
    isBackward,
  };
}
