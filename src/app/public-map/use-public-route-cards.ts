import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { backMove } from '@/features/routes/cards/card-stack';
import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import { LIVERY_LINE } from '@/features/routes/map/livery-line';
import type { RouteCardsOptions } from '@/features/routes/map/route-cards-options';
import { useFromYou, type FromYouState } from '@/features/routes/map/use-from-you';
import { useOthersHidden } from '@/features/routes/map/use-others-hidden';
import { useRouteCards } from '@/features/routes/map/use-route-cards';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { Behind } from '@/features/routes/map/walk-drawing';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

import { useLeftTrips, useTripBehind } from './trip-behind';
import { useTripCount } from './usage-counts/use-trip-count';
import { useSearchPick } from './use-search-pick';

/** What an open trip goes back to: the card kept behind it, Go here, the routes near, or the map. */
export type TripBacksTo = 'list' | 'place' | 'go-here' | 'near' | 'map';

/** A route near's trip as IdleSheet has it: with the way behind where it is boarded, while drawn. */
export interface PublicFromYou extends FromYouState {
  /**
   * The way behind, in a paler shade of the colour the trip wears (WalkToBoard); null once a start
   * or a ride is picked on the trip, whose own pale is then what the map draws.
   */
  behind: Behind | null;
}

/** A way's two straight walks, to board and from the stop, for the camera to take in. */
const wayWalks = ({ option: { boardAt, getOffAt }, start, end }: GoHereWay) => [
  [start, boardAt.point.coordinates],
  [getOffAt.point.coordinates, end],
];

/** No ends or names of the layer's own over a way of Go here's (RideMarks). */
const NO_RIDES: ReturnType<typeof useRouteCards>['rides'] = [];

/**
 * The route cards as the public map has them (useRouteCards), with a route near's trip from where
 * its list was measured (useFromYou) on their camera, for IdleSheet, and the other routes off the
 * map while a trip is open (useOthersHidden). Called here, not inside useRouteCards, so the studio,
 * which has no Routes near and keeps every route in sight, carries none of it.
 *
 * A trip here is left by its back button (TripBackButton), Escape or the phone's Back, all three to
 * the same place (`backMove`): the card it was picked from, or the map. Never, as the studio's is,
 * to a list of the routes sharing its ends, which nobody asked for. A place's card opened over it
 * gives it back however it is closed (useTripBehind).
 *
 * The place card of a pick in search (useSearchPick) is one of the cards here: `cards.open` while
 * it is up, closed by Back, and let go as any other card opens. It stands at the height the first
 * card rests at (`setIdleSnap`), so the camera and the next card read its height as that card's.
 * Go here is one step over it: Back closes Go here, then the place's card, and a tap anywhere on
 * the map closes Go here alone, so a stray one never loses the place. A trip opened from one of
 * its ways leaves it waiting behind (`way`), and any way out of the trip shows it again. That trip
 * has a card and marks of its own (SearchPlaceCard), so the layer is given none to draw.
 */
export function usePublicRouteCards<V extends Direction, S extends Hotspot>(
  map: MapLibreMap | null,
  saved: ReturnType<typeof useSavedRoutes<V>>,
  hotspots: ReturnType<typeof useSavedHotspots<S>>,
  options: Omit<RouteCardsOptions, 'fromYou' | 'ownCard' | 'walks'>,
) {
  const fromYou = useFromYou(saved.selected, hotspots.hotspots, hotspots.hotspotsAlong);
  const searchPick = useSearchPick();
  const { picked, isGoHereOpen, letGo } = searchPick;
  const isTripOpen = saved.selected !== null;
  const isPlaceBehind = hotspots.selected !== null;
  const leftTrips = useLeftTrips(saved.selected, hotspots.selected);
  const { isTripBehind } = leftTrips;
  const onTripDrawn = useTripCount(saved.selected, leftTrips.left);
  const placeOverTrip = isTripBehind ? { close: options.hush(leftTrips.goBack) } : null;
  const { way } = searchPick;
  const isOverGoHere = way !== null && isTripOpen;
  if (way && !isOverGoHere) searchPick.setWay(null);
  const closePick = isGoHereOpen ? searchPick.closeGoHere : () => searchPick.back();
  const ownCard =
    picked && !isOverGoHere
      ? { close: options.hush(closePick), leave: isGoHereOpen ? searchPick.closeGoHere : letGo }
      : placeOverTrip;
  const walks = isOverGoHere ? wayWalks(way) : null;
  const routeCards = useRouteCards(map, saved, hotspots, { ...options, fromYou, ownCard, walks });
  if (picked && routeCards.cards.open && !isOverGoHere) letGo();
  const { openPlace, backToTrip } = useTripBehind(leftTrips, saved, hotspots, routeCards, fromYou);
  useOthersHidden(map, isTripOpen, isTripBehind || isGoHereOpen);
  // Kept while the trip is open, or behind a place's card: "Other routes" lets the walk go, and the
  // sheet still comes back.
  const [isFromNear, setIsFromNear] = useState(false);
  const isNearHeld = (isTripOpen || isTripBehind) && (isFromNear || fromYou.held !== null);
  if (isNearHeld !== isFromNear) setIsFromNear(isNearHeld);
  const { ride, backFromTrip } = routeCards.camera;
  const { tripLivery, choosing, closeAll } = routeCards.cards;
  const move = backMove({
    trip: isTripOpen,
    place: isPlaceBehind,
    list: choosing,
    tripBehind: false,
  });
  const hasCardBehind = move === 'trip-to-behind';
  const cardBehind: TripBacksTo = isPlaceBehind ? 'place' : 'list';
  const noCard: TripBacksTo = isOverGoHere ? 'go-here' : 'map';
  const firstCard: TripBacksTo = isNearHeld ? 'near' : noCard;
  const tripBacksTo: TripBacksTo = hasCardBehind ? cardBehind : firstCard;
  // The split's pale is the trip's only while no start or ride is picked (useRouteCards).
  const isSplitDrawn = ride.startId === null && !ride.ridden;
  const behind =
    isSplitDrawn && fromYou.ridden && tripLivery
      ? { pale: fromYou.ridden.pale, look: LIVERY_LINE[tripLivery] }
      : null;
  const shown: PublicFromYou = { ...fromYou, behind };
  return {
    ...routeCards,
    cards: {
      ...routeCards.cards,
      open: routeCards.cards.open || picked !== null,
      tripLivery: isOverGoHere ? null : tripLivery,
      tripBehind: isTripBehind,
    },
    rides: isOverGoHere ? NO_RIDES : routeCards.rides,
    camera: { ...routeCards.camera, fromYou: shown, openPlace },
    // The list the trip was picked from stays hidden behind the place's card, its controls too.
    listUp: isTripBehind ? null : routeCards.listUp,
    backToTrip: options.hush(backToTrip),
    closePlace: options.hush(backToTrip) ?? routeCards.closePlace,
    leaveTrip: options.hush(hasCardBehind ? backFromTrip : null) ?? closeAll,
    /** For the trip's card to say its body is drawn (useTripCount). */
    onTripDrawn,
    /** Null with no trip open. */
    backsTo: isTripOpen ? tripBacksTo : null,
    searchPick: {
      ...searchPick,
      // The field pressed with a trip over Go here: back to the results from both.
      back: (isFromKeyboard?: boolean) => {
        if (isOverGoHere) closeAll();
        searchPick.back(isFromKeyboard);
      },
    },
  };
}
