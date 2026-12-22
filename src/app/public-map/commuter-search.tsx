import type { MapLibreMap } from 'maplibre-gl';
import { Suspense } from 'react';

import { isLocationGranted } from '@/features/locator';
import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import { isPlaceSearchShown } from '@/shared/config/env';
import type { LngLat } from '@/shared/utils/geo';

import { SearchResultsPart } from './lazy-parts';
import { SearchPanel } from './search-panel';
import { searchPanelTop } from './sheet-top-under-search';
import type { usePublicRouteCards } from './use-public-route-cards';
import type { SearchField } from './use-search-field';

interface CommuterSearchProps {
  map: MapLibreMap | null;
  /** The page's field (useSearchField). */
  search: SearchField;
  /** What it searches: the map's routes under its filter, and its places. */
  saved: ReturnType<typeof useSavedRoutes>;
  hotspots: ReturnType<typeof useSavedHotspots>;
  /** What a pick opens: a place's card, a route's cards, a trip near a landmark. */
  routeCards: ReturnType<typeof usePublicRouteCards>;
  /**
   * Where the commuter is: read now, and the first fix since location came on (useCommuterWhere);
   * and asking for it, as the locate button does.
   */
  where: { now: () => LngLat | null; fix: LngLat | null; turnOn: () => void };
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
  routeCards: { cards, camera },
  where,
  notices,
}: CommuterSearchProps) {
  if (!isPlaceSearchShown) return null;
  // A route's two directions listed, a card each, at the height a tap on its line opens them.
  const handlePickRoute = (routeId: string) => {
    const own = saved.directions.filter((direction) => direction.routeId === routeId);
    if (own.length === 0) return;
    cards.closeAll();
    saved.openList(own, own[0], 'both-ways');
    cards.height.onSnap(TRIP_OPENS_AT);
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
            whereNow={where.now}
            whereFix={where.fix}
            location={{ isGranted: isLocationGranted, turnOn: where.turnOn }}
            onPick={(hotspot) => camera.openPlace(hotspot.id)}
            onPickRoute={handlePickRoute}
            onCloseCards={cards.closeAll}
            onGoHere={(landmark, near, hintuan) => camera.goHere(landmark, near, hintuan.id)}
            onSearchRestart={camera.letGoalGo}
            isUnderUpdate={notices.isUnderUpdate}
          />
        </Suspense>
      )}
    </>
  );
}
