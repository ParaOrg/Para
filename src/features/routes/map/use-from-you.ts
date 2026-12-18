import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { Ridden } from './use-ride-to';
import type { WalkEnds } from './use-street-walk';
import { fromYouBoard, placesBoarding, type BoardSplit } from '../model/board-split';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import { directionLine, isLoop, type Direction } from '../model/routes';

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
 * direction opened, for Vice Versa's the nearest place it boards (placesBoarding). Let go as the
 * trip closes, another route takes its place, or a trip is opened any other way (`letGo`). Each is
 * worked out once per line, and again as a direction's full line comes in.
 */
export function useFromYou(
  selected: Direction | null,
  hotspots: readonly Hotspot[],
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => readonly Hotspot[],
  openTrip: (v: Direction, livery?: Livery) => void,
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
  // By its place, so a split worked out afresh at the same point keeps the walk found for it.
  const [endLng, endLat] = split?.at ?? fromYou?.board.point.coordinates ?? [0, 0];
  const walkEnds = useMemo<WalkEnds | null>(
    () => (fromYou ? { start: fromYou.start, end: [endLng, endLat] } : null),
    [fromYou, endLng, endLat],
  );
  return {
    held: fromYou,
    /** The open direction split where it is boarded; null with no route opened from Routes near. */
    split,
    /** The place it is boarded at; null on the road, or with none opened. */
    boardPlace: split?.place ?? null,
    ridden,
    /** Where the walk starts and where the shown direction is boarded (useStreetWalk); null with none. */
    walkEnds,
    /** A route near tapped: its trip, from `from`. */
    open: (v: Direction, livery: Livery, from: FromYouStart) => {
      setHeld({ ...from, routeId: v.routeId, directionId: v.id });
      openTrip(v, livery);
    },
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
