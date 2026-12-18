import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { Ridden } from './use-ride-to';
import { boardSplit, type BoardSplit } from '../model/board-split';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import { isLoop, type Direction } from '../model/routes';
import { walkLine } from '../model/walk-to-board';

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
  /** The direction tapped, whose place to board the walk goes to whichever way the trip shows. */
  directionId: string;
}

/**
 * A route opened from Routes near: its trip, with the walk from where the list was measured to the
 * place it is boarded (walkLine), and the open direction's line split there (boardSplit), the way
 * behind drawn in the trip's pale (`ridden`, useLitRides). Vice Versa splits the other direction
 * at the same place, the walk kept. Let go as the trip closes or another route takes its place; a
 * trip opened any other way has none. Each is worked out once per line, so what is drawn is not
 * drawn afresh each render, and again as a direction's full line comes in.
 */
export function useFromYou(
  directions: readonly Direction[],
  selected: Direction | null,
  hotspots: readonly Hotspot[],
  openTrip: (v: Direction, livery?: Livery) => void,
) {
  const [held, setHeld] = useState<FromYou | null>(null);
  const fromYou = held && selected?.routeId === held.routeId ? held : null;
  if (held && !fromYou) setHeld(null);
  const split = useMemo(
    () => (fromYou && selected ? boardSplit(selected, hotspots, fromYou.board.id) : null),
    [fromYou, selected, hotspots],
  );
  const ridden = useMemo(() => behindInPale(selected, split), [selected, split]);
  const walk = useMemo(() => {
    if (!fromYou) return null;
    const tapped = directions.find((v) => v.id === fromYou.directionId);
    const at = tapped && boardSplit(tapped, hotspots, fromYou.board.id)?.at;
    return walkLine(fromYou.start, at ?? fromYou.board.point.coordinates);
  }, [fromYou, directions, hotspots]);
  return {
    held: fromYou,
    /** The open direction split where it is boarded; null with no route opened from Routes near. */
    split,
    ridden,
    /** The walk from the start to where the direction tapped is boarded; null with none. */
    walk,
    /** A route near tapped: its trip, from `from`. */
    open: (v: Direction, livery: Livery, from: FromYouStart) => {
      setHeld({ ...from, routeId: v.routeId, directionId: v.id });
      openTrip(v, livery);
    },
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
