import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useLayoutEffect, useRef } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';
import { sliceLine } from '@/shared/utils/geo';

import type { FromYouState } from './use-from-you';
import { overview, useCameraBefore } from './use-overviews';

/**
 * How far along the way ahead the camera takes in, with the walk: little enough that on a phone the
 * map stays at the basemap's deepest tiles, the ones with the footways the walk is found along.
 */
const AHEAD_FRAMED_M = 600;

interface FromYouCameraInputs {
  /** The route opened from Routes near, and its split (useFromYou). */
  fromYou: Pick<FromYouState, 'held' | 'split' | 'walkEnds'>;
  /** The sheet on show, which the camera keeps clear of (useCardCamera's openSheet). */
  dock: () => HTMLElement | null;
  snap: Snap;
  /** Any card up: the camera goes back only once none is, the routes near showing again. */
  isCardOpen: boolean;
  /** The camera back on the commuter, following them again (the locator's locate). */
  onBackToCommuter: () => void;
}

/**
 * The camera with a route opened from Routes near. As it opens: the walk, from where the list was
 * measured to where the route is boarded, and the first AHEAD_FRAMED_M of the way ahead, clear of
 * the sheet and the panel (overview), not the whole route. Vice Versa leaves it where it is, as
 * SWITCH does. Once the cards close, the camera goes back so the routes near read as they did: to
 * the commuter, following them, when the list was theirs, else where the commuter had it, so the
 * middle in sight is the one listed from.
 */
export function useFromYouCamera(
  map: MapLibreMap | null,
  { fromYou, dock, snap, isCardOpen, onBackToCommuter }: FromYouCameraInputs,
): void {
  const before = useCameraBefore(map);
  // The way back the frame owes, from the first route opened till the cards close.
  const owed = useRef<'commuter' | 'camera' | null>(null);
  const now = useRef({ fromYou, dock, snap, onBackToCommuter });
  // Kept current as each render commits, ahead of the effects below.
  useLayoutEffect(() => {
    now.current = { fromYou, dock, snap, onBackToCommuter };
  });

  const { held } = fromYou;
  useEffect(() => {
    if (!map || !held) return;
    if (owed.current === null) {
      owed.current = held.isFromCommuter ? 'commuter' : 'camera';
      if (!held.isFromCommuter) before.keep();
    }
    const { split, walkEnds } = now.current.fromYou;
    const ahead = sliceLine(split?.ahead ?? [], 0, AHEAD_FRAMED_M);
    const walk = walkEnds ? [walkEnds.start, walkEnds.end] : [];
    overview(map, [walk, ahead], now.current.dock(), now.current.snap);
  }, [map, held, before]);

  // Before any passive effect of the commit the cards close in: the camera already on its way back
  // as MiddleInSight looks, so it reads the middle the list was measured from, not the walk's.
  useLayoutEffect(() => {
    if (held || isCardOpen || owed.current === null) return;
    if (owed.current === 'commuter') now.current.onBackToCommuter();
    else before.back();
    owed.current = null;
  }, [held, isCardOpen, before]);
}
