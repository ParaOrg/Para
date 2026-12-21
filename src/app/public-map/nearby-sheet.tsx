import { useEffect, useRef } from 'react';

import { NearbyRoutes } from '@/features/routes/cards/nearby-routes';
import { ROUTE_SHEET_SHAPE } from '@/features/routes/cards/route-sheet-shape';
import type { WayRule } from '@/features/routes/model/departures';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Livery } from '@/features/routes/model/liveries';
import type { Direction } from '@/features/routes/model/routes';
import type { NearbyPlace } from '@/features/routes/model/routes-nearby';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { DonationCard } from './donation-card';
import type { ExploreSearch } from './explore-cards';

interface NearbySheetProps {
  /** Behind a card: kept, as the route list is behind its trip. */
  hidden: boolean;
  /** Where to board, nearest first, and the routes offered there (routesNearby). */
  places: readonly NearbyPlace<Direction>[];
  /** Found round the middle of the map in sight, not the commuter: said, for a screen reader. */
  isFromMiddle: boolean;
  /** The page's way round (useNearerWay), as its lists go. */
  way: WayRule;
  /** Where it rests, kept by the page: the height the next card opens at too (useCardStack). */
  height: SheetHeight;
  /** A route picked: its trip from the place it is boarded (useFromYou). */
  onRoute: (v: Direction, livery: Livery, board: Hotspot) => void;
  /** A phone's search: its head on top, and its list in place of the routes while it has one. */
  search?: Omit<ExploreSearch, 'isRaised'>;
}

/**
 * The routes near, with nothing open on the public map: the route list's own sheet (RouteCardList),
 * its look, its Low and full height, scrolling only at full, with Help make Para better at its
 * end, as the list has. Unlike the list it rests on the map: it never closes, takes no focus, and
 * lights no routes. Every route near is listed, nearest first. Not fitted to what it holds, so
 * its middle stays the middle however many routes are near, and the camera with it.
 */
export function NearbySheet({
  hidden,
  places,
  isFromMiddle,
  way,
  height,
  onRoute,
  search,
}: NearbySheetProps) {
  // The row a trip was opened from. Hidden behind the trip, it loses the focus before the trip's
  // dialog can note it, so the focus is given back here once the sheet shows again, if nothing
  // else has taken it meanwhile.
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (hidden) return;
    const row = opener.current;
    opener.current = null;
    const now = document.activeElement;
    if (row?.isConnected && (now === null || now === document.body))
      row.focus({ preventScroll: true });
  }, [hidden]);
  const handleRoute = (v: Direction, livery: Livery, board: Hotspot) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    onRoute(v, livery, board);
  };
  return (
    <BottomSheet
      label="Routes near"
      testId="near"
      hidden={hidden}
      isResting
      // Never called: a resting sheet has no Escape and no pull to close it.
      onClose={() => undefined}
      height={height}
      floats="dock"
      shape={ROUTE_SHEET_SHAPE}
      handle="hidden"
      header={search?.head ?? null}
    >
      {search?.body}
      <div hidden={search?.isSearching} className="flex flex-col">
        {/* Which point the routes are near, which only the map shows: said politely as it changes,
            never on a pan, since it changes only between the two. Placeholder copy. */}
        <p data-testid="near-from" aria-live="polite" className="sr-only">
          {isFromMiddle ? 'Routes near the middle of the map' : 'Routes near you'}
        </p>
        <NearbyRoutes places={places} way={way} onRoute={handleRoute} />
        <DonationCard isListEnd />
      </div>
    </BottomSheet>
  );
}
