import { useEffect, useRef, useState } from 'react';

import type { FromYouState } from '@/features/routes/map/use-from-you';
import type { KeptPicks } from '@/features/routes/map/use-ride-picks';
import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Livery } from '@/features/routes/model/liveries';
import type { Direction } from '@/features/routes/model/routes';
import type { Snap } from '@/shared/ui/sheet-gesture';
import { noop } from '@/shared/utils/noop';

/*
 * A trip on the public map stepped behind a place's card, its Start's or its End's name tapped.
 * Whatever closes that card brings the trip back as it was left, so no stray tap loses it. A route
 * opened on that card is one more step on the way: its trip goes back to the card, and the card to
 * the trip behind it. (The studio's, useCardStack's, closes both and lets the first trip go.)
 */

/** A trip as it was left for a place's card. */
interface LeftTrip {
  id: string;
  /** The place whose card it was opened from, kept behind it; null with none. */
  hotspotId: string | null;
  snap: Snap;
  livery: Livery | null;
  picks: KeptPicks;
  /** Its walk, opened from Routes near (useFromYou). */
  walk: FromYouState['held'];
}

/** The trips left behind the place's card on show, the last one next to come back. */
export function useLeftTrips(selected: object | null, place: object | null) {
  const [left, setLeft] = useState<readonly LeftTrip[]>([]);
  // The way back goes with its cards: the search or a load may close them all.
  if (left.length > 0 && !place) setLeft([]);
  // Back's own move is useRouteCards', which is called before the cards this goes back through are.
  const goBackRef = useRef<() => void>(noop);
  const isTripBehind = left.length > 0 && !!place && !selected;
  return {
    left,
    setLeft,
    goBackRef,
    /** A place's card stands in front of a trip. */
    isTripBehind,
    /** That card closed for the trip, for what is set before the cards are (`ownCard`). */
    goBack: () => goBackRef.current(),
  };
}

/** What the cards do with a trip behind a place's card: opening that card, and the way back. */
export function useTripBehind<V extends Direction, S extends Hotspot>(
  { left, setLeft, goBackRef, isTripBehind }: ReturnType<typeof useLeftTrips>,
  saved: ReturnType<typeof useSavedRoutes<V>>,
  hotspots: ReturnType<typeof useSavedHotspots<S>>,
  { cards, camera }: RouteCardsState<V, S>,
  fromYou: FromYouState,
) {
  const { ride } = camera;
  const trip = saved.selected;

  /** A place's name on the map tapped: its card, over the trip if one is open. */
  const openPlace = (hotspotId: string) => {
    if (!trip && !isTripBehind) return camera.openPlace(hotspotId);
    if (trip) {
      const { pickedId, startId, endPicked } = ride;
      const leaving: LeftTrip = {
        id: trip.id,
        hotspotId: hotspots.selected?.id ?? null,
        snap: cards.snap,
        livery: cards.tripLivery,
        picks: { pickedId, startId, endPicked },
        walk: fromYou.held,
      };
      setLeft([...left, leaving]);
    }
    const dock = trip ? camera.tripDock : camera.hotspotDock;
    saved.select(null, { keepList: true });
    hotspots.show(hotspotId, cards.clearOf(dock), { keepList: true });
  };

  const backToTrip = () => {
    const was = left.at(-1);
    if (!was) return;
    setLeft(left.slice(0, -1));
    cards.openTrip(was, was.livery ?? undefined);
    hotspots.select(was.hotspotId, { keepList: true });
    cards.height.onSnap(was.snap);
    ride.resume(was.id, was.picks);
    const walked = saved.directions.find((v) => v.id === was.walk?.directionId);
    if (was.walk && walked) fromYou.open(walked, was.walk);
  };
  useEffect(() => {
    goBackRef.current = backToTrip;
  });

  return { openPlace, backToTrip: isTripBehind ? backToTrip : null };
}
