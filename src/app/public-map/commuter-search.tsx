import type { MapLibreMap } from 'maplibre-gl';
import { Suspense } from 'react';

import { isLocationGranted } from '@/features/locator';
import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import { isPlaceSearchShown } from '@/shared/config/env';
import type { LngLat } from '@/shared/utils/geo';

import { SearchResultsPart } from './lazy-parts';
import { SearchPanel } from './search-panel';
import { searchPanelTop } from './sheet-top-under-search';
import type { usePublicRouteCards } from './use-public-route-cards';
import type { SearchField } from './use-search-field';
import { useSearchGoHere } from './use-search-go-here';
import type { PickedPlace } from './use-search-pick';

interface CommuterSearchProps {
  map: MapLibreMap | null;
  /** The page's field (useSearchField). */
  search: SearchField;
  /** What it searches: the map's routes under its filter, and its places. */
  saved: ReturnType<typeof useSavedRoutes>;
  hotspots: ReturnType<typeof useSavedHotspots>;
  /** What a pick opens: the place card, or a route's cards. */
  routeCards: ReturnType<typeof usePublicRouteCards>;
  /**
   * Where the commuter is: read now, and the first fix since location came on (useCommuterWhere);
   * and asking for it, as the locate button does.
   */
  where: { now: () => CommuterWhere | null; fix: LngLat | null; turnOn: () => void };
  /** The notices the wide map's panel steps down under (Notices). */
  notices: { isUnderUpdate: boolean; isUnderOfflinePill: boolean };
}

/**
 * The public map's search, as the page wires it: on a wide
 * map the field in its panel (SearchPanel); on a phone it is in the first card's head (IdleSheet),
 * and nothing is drawn here but the search itself. The search (SearchResultsPart) is fetched on the
 * field's first focus, then kept. Nothing at all where place search is off (VITE_PLACE_SEARCH).
 */
export function CommuterSearch({
  map,
  search,
  saved,
  hotspots,
  routeCards,
  where,
  notices,
}: CommuterSearchProps) {
  const goHere = useSearchGoHere({ saved, hotspots, routeCards, where, notices });
  if (!isPlaceSearchShown) return null;
  const { cards, searchPick } = routeCards;
  // A route's two directions listed, a card each, at the height a tap on its line opens them.
  const handlePickRoute = (routeId: string) => {
    const own = saved.directions.filter((direction) => direction.routeId === routeId);
    if (own.length === 0) return;
    cards.closeAll();
    saved.openList(own, own[0], 'both-ways');
    cards.height.onSnap(TRIP_OPENS_AT);
  };
  // A place's card, at the height a route's opens at, in the place of any card open.
  const handlePickPlace = (place: PickedPlace) => {
    cards.closeAll();
    cards.setIdleSnap(TRIP_OPENS_AT);
    searchPick.open(place);
  };
  return (
    <>
      {search.isFloating && (
        <SearchPanel
          search={search}
          topClass={searchPanelTop(notices.isUnderUpdate, notices.isUnderOfflinePill)}
        />
      )}
      {search.isAsked && (
        <Suspense fallback={null}>
          <SearchResultsPart
            map={map}
            search={search}
            hotspots={hotspots.hotspots}
            directions={saved.directions}
            modePicks={saved.modePicks}
            links={hotspots.links}
            whereNow={() => where.now()?.at ?? null}
            whereFix={where.fix}
            location={{ isGranted: isLocationGranted, turnOn: where.turnOn }}
            searchPick={searchPick}
            cardHeight={{ snap: cards.snap, onSnap: cards.setIdleSnap }}
            onPickPlace={handlePickPlace}
            onPickRoute={handlePickRoute}
            onCloseCards={cards.closeAll}
            goHere={goHere}
            isUnderUpdate={notices.isUnderUpdate}
          />
        </Suspense>
      )}
    </>
  );
}
