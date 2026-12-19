import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { LIVERY_LINE } from './livery-line';
import type { Ridden } from './use-ride-to';
import type { WalkEnds } from './use-street-walk';
import type { Behind } from './walk-drawing';
import { kerbOf } from '../geo/kerb';
import { fromYouBoard, placesBoarding, type BoardSplit } from '../model/board-split';
import type { Hotspot } from '../model/hotspots';
import { liveryOf } from '../model/liveries';
import { directionLine, isLineMode, isLoop, type Direction } from '../model/routes';

/** Where a route near was opened from: the point its list was measured from, and its place to board. */
export interface FromYouStart {
  /** The commuter's place or the middle in sight (useRoutesNear's `at`): where the walk starts. */
  start: LngLat;
  /** The start is the commuter's own place: Back brings the camera to them again. */
  isFromCommuter: boolean;
  /** The nearest place to board the route, as the list found it (routesNearby). */
  board: Hotspot;
}

/** A route opened from Routes near, for as long as its trip is open. */
interface FromYou extends FromYouStart {
  /** The route opened: Vice Versa keeps the walk, another route lets it go. */
  routeId: string;
  /** The direction opened, boarded where the list found it; Vice Versa's finds its own place. */
  directionId: string;
}

/**
 * A route opened from Routes near: its trip, with the walk from where the list was measured to
 * where the shown direction is boarded, and its line split there (fromYouBoard), the way behind
 * drawn in the trip's pale (`ridden`, useLitRides). A route that stops anywhere is boarded at the
 * point of its line nearest the start, any other at its place to board: the list's for the
 * direction opened, for Vice Versa's the nearest place it boards (placesBoarding); a road route's
 * walk ends on the kerb on the right of travel (boardedAt). Let go as the trip closes, another
 * route takes its place, or a trip is opened any other way (`letGo`). Each is worked out once per
 * line, and again as a direction's full line comes in. The public map's alone
 * (usePublicRouteCards): the studio's cards carry none of it.
 */
export function useFromYou(
  selected: Direction | null,
  hotspots: readonly Hotspot[],
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => readonly Hotspot[],
) {
  const [held, setHeld] = useState<FromYou | null>(null);
  const fromYou = held && selected?.routeId === held.routeId ? held : null;
  if (held && !fromYou) setHeld(null);
  const split = useMemo(() => {
    if (!fromYou || !selected) return null;
    const boarding =
      selected.id === fromYou.directionId
        ? [fromYou.board.id]
        : placesBoarding(selected, hotspotsAlong(selected.id, directionLine(selected)));
    return fromYouBoard(selected, hotspots, fromYou.start, boarding);
  }, [fromYou, selected, hotspots, hotspotsAlong]);
  const ridden = useMemo(() => behindInPale(selected, split), [selected, split]);
  // The way behind again, over the trip's pale, in a paler shade of its own colour (WalkToBoard).
  const behind = useMemo<Behind | null>(
    () =>
      ridden && selected ? { pale: ridden.pale, look: LIVERY_LINE[liveryOf(selected)] } : null,
    [ridden, selected],
  );
  // With no split yet, the list's place, for the direction opened alone: Vice Versa's is not
  // boarded there, so it has no walk until its own split is worked out.
  const listed = fromYou && selected?.id === fromYou.directionId ? fromYou.board : null;
  const end = split ? boardedAt(selected, split) : (listed?.point.coordinates ?? null);
  // By its place, so a split worked out afresh at the same point keeps the walk found for it.
  const [endLng, endLat] = end ?? [0, 0];
  const hasEnd = end !== null;
  const walkEnds = useMemo<WalkEnds | null>(
    () => (fromYou && hasEnd ? { start: fromYou.start, end: [endLng, endLat] } : null),
    [fromYou, hasEnd, endLng, endLat],
  );
  return {
    held: fromYou,
    /** The open direction split where it is boarded; null with no route opened from Routes near. */
    split,
    /** The place it is boarded at; null on the road, with no walk, or with none opened. */
    boardPlace: split ? split.place : listed,
    ridden,
    behind,
    /** Where the walk starts and where the shown direction is boarded (useStreetWalk); null with none. */
    walkEnds,
    /** A route near tapped, its trip opened in the same turn: held from `from`. */
    open: (v: Direction, from: FromYouStart) =>
      setHeld({ ...from, routeId: v.routeId, directionId: v.id }),
    /** A trip opened another way, from the map, search or a place's card: no walk to it. */
    letGo: () => setHeld(null),
  };
}

/** What useFromYou gives the page. */
export type FromYouState = ReturnType<typeof useFromYou>;

/**
 * The split as a ride the map draws (useLitRides): ahead as ridden, behind in the trip's pale. None
 * on a loop, which comes round to where it is boarded, nor with nothing behind.
 */
function behindInPale(selected: Direction | null, split: BoardSplit | null): Ridden | null {
  if (!selected || !split || isLoop(selected) || split.behind.length < 2) return null;
  return { directionId: selected.id, line: split.ahead, pale: [split.behind], isBackwards: false };
}

/**
 * Where the walk to `v` ends at its split: a road route's kerb on the right of travel (kerbOf), so
 * Vice Versa's walk crosses to the other side; a train's, the ferry's or the busway's on its line,
 * at its station.
 */
function boardedAt(v: Direction | null, split: BoardSplit): LngLat {
  return isLineMode(v?.route?.mode) ? split.at : kerbOf(split.at, split.ahead, split.behind);
}
