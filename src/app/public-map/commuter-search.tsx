import type { MapLibreMap } from 'maplibre-gl';
import { Suspense } from 'react';

import { isLocationGranted } from '@/features/locator';
import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import type { GoHerePage } from '@/features/routes/cards/go-here-body';
import { useFareKind } from '@/features/routes/cards/use-fare-kind';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import { fetchLine } from '@/features/routes/published/fetch-line';
import { isPlaceSearchShown } from '@/shared/config/env';
import type { LngLat } from '@/shared/utils/geo';

import { SearchResultsPart } from './lazy-parts';
import { raisedSnapOn } from './raised-snap';
import { SearchPanel } from './search-panel';
import { searchPanelTop } from './sheet-top-under-search';
import type { usePublicRouteCards } from './use-public-route-cards';
import type { SearchField } from './use-search-field';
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
  routeCards: { cards, camera, searchPick },
  where,
  notices,
}: CommuterSearchProps) {
  const [fareKind] = useFareKind();
  if (!isPlaceSearchShown) return null;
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
  // Go here raised as the search is, for its box and more than one of its ways (Figma frame 8).
  const handleGoHere = () => {
    const from = where.now();
    if (!from) return;
    const cardSnap = cards.snap;
    const raised = raisedSnapOn(camera.root.current);
    if (raised !== null) cards.setIdleSnap(raised);
    searchPick.openGoHere(from.at, () => cards.setIdleSnap(cardSnap));
  };
  // TODO: with location off it asks where from (go-here ticket 10); until then, no button.
  const canGoHere = where.fix !== null && saved.directions.length > 0 && hotspots.links.length > 0;
  // A way's trip, its two hintuans picked, over Go here.
  const handleOpenWay: GoHerePage['onOpenTrip'] = (direction, picks) => {
    searchPick.setIsTripOver(true);
    camera.openTrip(direction);
    camera.ride.resume(direction.id, picks);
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
            goHere={{
              onOpen: canGoHere ? handleGoHere : undefined,
              page: {
                index: {
                  directions: saved.directions,
                  hotspots: hotspots.hotspots,
                  links: hotspots.links,
                },
                hotspotsAlong: hotspots.hotspotsAlong,
                loadLine: fetchLine,
                isDiscounted: fareKind === 'discounted',
                whereNow: where.now,
                onOpenTrip: handleOpenWay,
              },
            }}
            isUnderUpdate={notices.isUnderUpdate}
          />
        </Suspense>
      )}
    </>
  );
}
