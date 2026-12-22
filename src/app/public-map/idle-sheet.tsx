import type { MapLibreMap } from 'maplibre-gl';
import { Suspense, useLayoutEffect, useState } from 'react';

import { LocatorEyes } from '@/features/locator';
import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import { MiddleInSight } from '@/features/routes/map/middle-in-sight';
import { useFromYouCamera } from '@/features/routes/map/use-from-you-camera';
import type { WayRule } from '@/features/routes/model/departures';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Livery } from '@/features/routes/model/liveries';
import type { Direction } from '@/features/routes/model/routes';
import type { NearbyPlace } from '@/features/routes/model/routes-nearby';
import { isPlaceSearchShown } from '@/shared/config/env';
import type { Snap } from '@/shared/ui/sheet-gesture';

import { ExploreCards, WalkToBoard } from './lazy-parts';
import { NearbySheet } from './nearby-sheet';
import { firstCardSearch } from './search-sheet-head';
import type { ExploreRest } from './use-explore-sheet';
import type { PublicFromYou } from './use-public-route-cards';
import { isGhostOut, type RoutesNear } from './use-routes-near';
import type { SearchField } from './use-search-field';

interface IdleSheetProps {
  map: MapLibreMap | null;
  near: RoutesNear;
  /** The routes near to offer (routesNearOf), kept while a card is up. */
  places: readonly NearbyPlace<Direction>[];
  /** The page's way round (useNearerWay), as its lists go. */
  way: WayRule;
  /** Whether a route list, a hotspot's card or a trip is up, its height, and the one cards open at. */
  cards: { open: boolean; snap: Snap; setIdleSnap: (snap: Snap) => void };
  /** The cards' camera (usePublicRouteCards): a route near's trip (useFromYou), the sheet on show. */
  camera: {
    fromYou: PublicFromYou;
    openSheet: () => HTMLElement | null;
    openTrip: (v: Direction, livery: Livery) => void;
  };
  /** "Turn on location…" tapped (ExploreCards), and the camera back on the commuter. */
  onLocate: () => void;
  /** The page's search field: on a phone it tops whichever first card shows (useSearchField). */
  search: SearchField;
}

/**
 * The public map with nothing open. With routes near the commuter or the middle of the map in
 * sight (MiddleInSight, a ghost with the commuter's dot's eyes drawn there once the map is moved,
 * out of their dot and home into it), their sheet (NearbySheet), resting at the middle
 * (TRIP_OPENS_AT) as a list a line's tap opens does, and where it was left while the routes
 * change; with none, the ways to explore and the donation card (ExploreCards). Always drawn, so
 * MiddleInSight hears a move made while a card is up, and each sheet's rest outlives the cards.
 * A route near tapped opens its trip from where the list was measured: the walk to where it is
 * boarded (WalkToBoard) and the camera on both (useFromYouCamera), until the cards close and the
 * camera goes back.
 */
export function IdleSheet({
  map,
  near,
  places,
  way,
  cards,
  camera,
  onLocate,
  search,
}: IdleSheetProps) {
  // Whole on a first visit, then Low once a card has opened: back from a card, Low.
  const [rest, setRest] = useState<ExploreRest>('open');
  if (cards.open && rest === 'open') setRest('low');
  const [nearSnap, setNearSnap] = useState<Snap>(TRIP_OPENS_AT);
  // Which first card shows; kept while the field is raised or focused, so routes near coming or
  // going never take the field away mid-search (the focus and a phone's keyboard with it).
  const [first, setFirst] = useState(places.length > 0 ? 'near' : 'explore');
  const wanted = places.length > 0 ? 'near' : 'explore';
  if (first !== wanted && !search.isHeld) setFirst(wanted);
  const isNearShown = !cards.open && first === 'near';
  const { setIdleSnap } = cards;
  const nearHeight = search.sheetHeight(nearSnap, setNearSnap); // Raised while the field is.
  // Its height is where the next card opens, and what the camera keeps the commuter clear of.
  useLayoutEffect(() => {
    if (isNearShown) setIdleSnap(nearSnap);
  }, [isNearShown, nearSnap, setIdleSnap]);
  const sheetSearch = isPlaceSearchShown ? firstCardSearch(search) : undefined;
  const { fromYou, openSheet, openTrip } = camera;
  const [hasWalked, setHasWalked] = useState(false);
  if (fromYou.walkEnds && !hasWalked) setHasWalked(true);
  useFromYouCamera(map, {
    fromYou,
    dock: openSheet,
    snap: cards.snap,
    isCardOpen: cards.open,
    onBackToCommuter: onLocate,
  });
  // The trip opened as any other, letting go of the last; then held from where the list was measured.
  const handleRoute = (v: Direction, livery: Livery, board: Hotspot) => {
    openTrip(v, livery);
    if (near.at) fromYou.open(v, { start: near.at, isFromCommuter: near.isAtCommuter, board });
  };
  return (
    <>
      {/* For the suites: how many places routes near lists now, the card held or not (phone-test). */}
      <span hidden data-testid="routes-near-count" data-count={places.length} />
      <MiddleInSight
        map={map}
        isUsed={isGhostOut(near, cards)}
        isAway={near.isFromMiddle}
        dotAt={near.dotAt}
        onHome={near.handleHome}
        onMoved={near.handleMoved}
        onSettle={near.handleSettle}
        ghostEyes={<LocatorEyes />}
      />
      {/* Fetched with the first walk, then kept: it empties the map of the last as the next comes. */}
      {map && hasWalked && (
        <Suspense fallback={null}>
          <WalkToBoard
            map={map}
            ends={fromYou.walkEnds}
            place={fromYou.boardPlace}
            behind={fromYou.behind}
          />
        </Suspense>
      )}
      {/* Hidden, not let go, behind a trip opened from it: the trip's focus goes back to its row. */}
      {first === 'near' && (
        <NearbySheet
          hidden={cards.open}
          places={places}
          isFromMiddle={near.isListedFromMiddle}
          way={way}
          height={nearHeight}
          onRoute={handleRoute}
          search={sheetSearch}
        />
      )}
      {!cards.open && first === 'explore' && (
        <Suspense fallback={null}>
          <ExploreCards
            onLocate={onLocate}
            startsAt={rest}
            onRest={(snap) => cards.setIdleSnap(snap)}
            search={sheetSearch}
          />
        </Suspense>
      )}
    </>
  );
}
