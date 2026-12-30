import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useMemo } from 'react';

import { useTripTimeline } from '@/features/routes/cards/use-trip-timeline';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { linkedHotspots } from '@/features/routes/model/linked-hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  StudioRouteLineDetail,
  type DraftTrip,
  type useDrawing,
  type useFollow,
  type AddWay,
} from '@/features/studio';
import type { LngLat } from '@/shared/utils/geo';

import { TripLibrary } from './trip-library';

interface PlaygroundDraftTripProps {
  map: MapLibreMap | null;
  /** The route that is a draft only, open from its draft (useDraftTrip). */
  trip: DraftTrip;
  /** The approved map: its routes, reloaded when a draft is approved from the detail. */
  saved: Pick<ReturnType<typeof useSavedRoutes<DirectionRow>>, 'directions' | 'reload'>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  draw: ReturnType<typeof useDrawing>;
  canEdit: boolean;
  /** The Playground is the map on show, not another over it. */
  isPlayground: boolean;
  opening: ReturnType<typeof useFollow>['opening'];
  /** Where a stop looked at should sit on the map, clear of what is open. */
  clearOfOpen: () => [number, number];
  /** Adds the route's undrawn way, saved into the same draft. */
  onAddOtherWay: (routeId: string, how: AddWay) => void;
}

/**
 * A route that is a draft only, read before Edit route edits it, its stops as its draft has them.
 * The empty map tapped and Back close it with the route cards (useRouteCards' `ownCard`), as they
 * leave an approved route's.
 */
export function PlaygroundDraftTrip({
  map,
  trip,
  saved,
  hotspots: approved,
  draw,
  canEdit,
  isPlayground,
  opening,
  clearOfOpen,
  onAddOtherWay,
}: PlaygroundDraftTripProps) {
  const { direction, directions, show, close } = trip;
  // The approved links too: the signboard library asks of the map's other routes.
  // An unpublished route still has the links it was published with: its draft's stand for them.
  const links = useMemo(() => {
    const drafted = new Set(trip.directions.map((v) => v.id));
    return [...approved.links.filter((l) => !drafted.has(l.directionId)), ...trip.links];
  }, [approved.links, trip.directions, trip.links]);
  const places = useMemo(
    () => [...approved.hotspots, ...trip.hotspots],
    [approved.hotspots, trip.hotspots],
  );
  const hotspotsAlong = useCallback(
    (directionId: string, line: readonly LngLat[] = []) =>
      linkedHotspots(links, places, directionId, line),
    [links, places],
  );
  const hotspots = { hotspots: places, hotspotsAlong };
  const timeline = useTripTimeline(direction, hotspots);
  if (!timeline) return null;
  return (
    <TripLibrary
      key={direction.routeId}
      isPlayground={isPlayground}
      map={map}
      direction={direction}
      directions={[
        ...saved.directions,
        ...directions.filter((way) => way.routeId === direction.routeId),
      ]}
      hotspots={{ hotspots: approved.hotspots, hotspotsAlong }}
    >
      {(signboardLibrary, isBehind) => (
        <StudioRouteLineDetail
          hidden={isBehind}
          map={map}
          direction={direction}
          saved={{ directions, selected: direction, reload: saved.reload }}
          hotspots={hotspots}
          draw={draw}
          timeline={timeline}
          canEdit={canEdit}
          isDraftOnly
          opening={opening}
          signboardLibrary={signboardLibrary}
          onShow={show}
          onAddOtherWay={(how) => {
            close();
            onAddOtherWay(direction.routeId, how);
          }}
          clearOfOpen={clearOfOpen}
          onBack={close}
          onClose={close}
        />
      )}
    </TripLibrary>
  );
}
