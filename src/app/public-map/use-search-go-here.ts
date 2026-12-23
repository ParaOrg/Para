import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import { useFareKind } from '@/features/routes/cards/use-fare-kind';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import { fetchLine } from '@/features/routes/published/fetch-line';

import { useIsWide } from './map-width';
import { raisedSnapOn } from './raised-snap';
import type { SearchGoHere } from './search-go-here';
import { tripSheet } from './trip-back-room';
import { useGoHereStart, type StartWhere } from './use-go-here-start';
import type { usePublicRouteCards } from './use-public-route-cards';

/** Where the commuter is, as the page has it for its search. */
export interface SearchWhere extends StartWhere {
  now: () => CommuterWhere | null;
}

interface SearchGoHereInputs {
  saved: ReturnType<typeof useSavedRoutes>;
  hotspots: ReturnType<typeof useSavedHotspots>;
  routeCards: ReturnType<typeof usePublicRouteCards>;
  where: SearchWhere;
  /** The notices a trip's sheet stops under at full height (tripSheet). */
  notices: { isUnderUpdate: boolean; isUnderOfflinePill: boolean };
}

/**
 * "Go here" as the page wires it (CommuterSearch): the list over the place's card, and a way's trip
 * over the list.
 */
export function useSearchGoHere({
  saved,
  hotspots,
  routeCards: { cards, camera, searchPick, leaveTrip },
  where,
  notices,
}: SearchGoHereInputs): SearchGoHere {
  const [fareKind] = useFareKind();
  const isWide = useIsWide(camera.root);
  // Raised as the search is, for its box and more than one of its ways (Figma frame 8).
  const raise = () => {
    const raised = raisedSnapOn(camera.root.current);
    if (raised !== null) cards.setIdleSnap(raised);
  };
  const start = useGoHereStart(where, searchPick.isGoHereOpen, raise);
  const handleGoHere = () => {
    const cardSnap = cards.snap;
    raise();
    start.begin(where.now()?.at ?? null);
    searchPick.openGoHere(() => cards.setIdleSnap(cardSnap));
  };
  const canGoHere = saved.directions.length > 0 && hotspots.links.length > 0;
  const handleOpenWay = (way: GoHereWay) => {
    const { direction } = way.option;
    searchPick.setWay(way);
    camera.openTrip(direction);
    camera.ride.resume(direction.id, way.picks);
  };
  // To the list again, planned from where they are by now; read here, as they may have moved since.
  const handleReplan = () => {
    raise();
    start.replan(where.now()?.at ?? null);
    leaveTrip();
  };
  const handleCloseWay = () => {
    leaveTrip();
    searchPick.closeGoHere();
  };
  return {
    onOpen: canGoHere ? handleGoHere : undefined,
    start,
    page: {
      index: {
        directions: saved.directions,
        hotspots: hotspots.hotspots,
        links: hotspots.links,
      },
      hotspotsAlong: hotspots.hotspotsAlong,
      loadLine: fetchLine,
      isDiscounted: fareKind === 'discounted',
      onOpenWay: handleOpenWay,
    },
    trip: {
      sheet: tripSheet(notices.isUnderUpdate, notices.isUnderOfflinePill && isWide),
      height: cards.height,
      dockRef: camera.tripDock,
      onBack: leaveTrip,
      onReplan: handleReplan,
      onClose: handleCloseWay,
      onShown: camera.overviewButton.go,
    },
  };
}
