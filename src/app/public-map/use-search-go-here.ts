import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import { useFareKind } from '@/features/routes/cards/use-fare-kind';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import { fetchLine } from '@/features/routes/published/fetch-line';
import type { LngLat } from '@/shared/utils/geo';

import { useIsWide } from './map-width';
import { raisedSnapOn } from './raised-snap';
import type { SearchGoHere } from './search-place-card';
import { tripSheet } from './trip-back-room';
import type { usePublicRouteCards } from './use-public-route-cards';

interface SearchGoHereInputs {
  saved: ReturnType<typeof useSavedRoutes>;
  hotspots: ReturnType<typeof useSavedHotspots>;
  routeCards: ReturnType<typeof usePublicRouteCards>;
  /** Where the commuter is: read now, and the first fix since location came on. */
  where: { now: () => CommuterWhere | null; fix: LngLat | null };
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
  const handleOpenWay = (way: GoHereWay) => {
    const { direction } = way.option;
    searchPick.setWay(way);
    camera.openTrip(direction);
    camera.ride.resume(direction.id, way.picks);
  };
  const handleCloseWay = () => {
    leaveTrip();
    searchPick.closeGoHere();
  };
  return {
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
      onOpenWay: handleOpenWay,
    },
    trip: {
      sheet: tripSheet(notices.isUnderUpdate, notices.isUnderOfflinePill && isWide),
      height: cards.height,
      dockRef: camera.tripDock,
      onBack: leaveTrip,
      onClose: handleCloseWay,
      onShown: camera.overviewButton.go,
    },
  };
}
