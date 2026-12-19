import type { MapLibreMap } from 'maplibre-gl';
import { Suspense, useLayoutEffect, useState } from 'react';

import { LocatorEyes } from '@/features/locator';
import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import { MiddleInSight } from '@/features/routes/map/middle-in-sight';
import type { WayRule } from '@/features/routes/model/departures';
import type { Livery } from '@/features/routes/model/liveries';
import type { Direction } from '@/features/routes/model/routes';
import type { NearbyPlace } from '@/features/routes/model/routes-nearby';
import type { Snap } from '@/shared/ui/sheet-gesture';

import { ExploreCards } from './lazy-parts';
import { NearbySheet } from './nearby-sheet';
import type { ExploreRest } from './use-explore-sheet';
import { isGhostOut, type RoutesNear } from './use-routes-near';

interface IdleSheetProps {
  map: MapLibreMap | null;
  near: RoutesNear;
  /** The routes near to offer (routesNearOf), kept while a card is up. */
  places: readonly NearbyPlace<Direction>[];
  /** The page's way round (useNearerWay), as its lists go. */
  way: WayRule;
  /** Whether a route list, a hotspot's card or a trip is up, and the height one opens at. */
  cards: { open: boolean; setIdleSnap: (snap: Snap) => void };
  /** A route near picked: its trip, as a RouteCard anywhere opens it. */
  onRoute: (v: Direction, livery: Livery) => void;
  /** "Turn on location…" tapped (ExploreCards). */
  onLocate: () => void;
}

/**
 * The public map with nothing open. With routes near the commuter or the middle of the map in
 * sight (MiddleInSight, a ghost with the commuter's dot's eyes drawn there once the map is moved,
 * out of their dot and home into it), their sheet (NearbySheet), resting at the middle
 * (TRIP_OPENS_AT) as a list a line's tap opens does, and where it was left while the routes
 * change; with none, the ways to explore and the donation card (ExploreCards). Always drawn, so
 * MiddleInSight hears a move made while a card is up, and each sheet's rest outlives the cards.
 */
export function IdleSheet({ map, near, places, way, cards, onRoute, onLocate }: IdleSheetProps) {
  // Whole on a first visit, then Low once a card has opened: back from a card, Low.
  const [rest, setRest] = useState<ExploreRest>('open');
  if (cards.open && rest === 'open') setRest('low');
  const [nearSnap, setNearSnap] = useState<Snap>(TRIP_OPENS_AT);
  const isNearShown = !cards.open && places.length > 0;
  const { setIdleSnap } = cards;
  // Its height is where the next card opens, and what the camera keeps the commuter clear of.
  useLayoutEffect(() => {
    if (isNearShown) setIdleSnap(nearSnap);
  }, [isNearShown, nearSnap, setIdleSnap]);
  return (
    <>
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
      {/* Hidden, not let go, behind a trip opened from it: the trip's focus goes back to its row. */}
      {places.length > 0 && (
        <NearbySheet
          hidden={cards.open}
          places={places}
          isFromMiddle={near.isListedFromMiddle}
          way={way}
          height={{ snap: nearSnap, onSnap: setNearSnap }}
          onRoute={onRoute}
        />
      )}
      {!cards.open && places.length === 0 && (
        <Suspense fallback={null}>
          <ExploreCards
            onLocate={onLocate}
            startsAt={rest}
            onRest={(snap) => cards.setIdleSnap(snap)}
          />
        </Suspense>
      )}
    </>
  );
}
