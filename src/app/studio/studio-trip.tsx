import type { MapLibreMap } from 'maplibre-gl';

import type { OpenTrip } from '@/features/routes/map/route-card-slots';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  StudioRouteLineDetail,
  type useDeleteActions,
  type useDrawing,
  type useFollow,
  type AddWay,
} from '@/features/studio';

import { TripLibrary } from './trip-library';

interface StudioTripProps {
  trip: OpenTrip<DirectionRow, HotspotRow>;
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  canEdit: boolean;
  /** The Playground is the map on show, not another over it. */
  isPlayground: boolean;
  opening: ReturnType<typeof useFollow>['opening'];
  deletes: ReturnType<typeof useDeleteActions>;
  /** Where a stop looked at should sit on the map, clear of what is open. */
  clearOfOpen: () => [number, number];
  /** Closes every card: Edit, Extend and drawing the other way start a drawing. */
  onCloseAll: () => void;
  /** Adds the route's undrawn way: drawn by hand, or from a line picked. */
  onAddOtherWay: (routeId: string, how: AddWay) => void;
}

/** The approved route that is open, read over the map. Keyed on the route: switching direction keeps it. */
export function StudioTrip({
  trip,
  map,
  draw,
  saved,
  hotspots,
  canEdit,
  isPlayground,
  opening,
  deletes,
  clearOfOpen,
  onCloseAll,
  onAddOtherWay,
}: StudioTripProps) {
  const { direction } = trip;
  const handleAddOtherWay = (how: AddWay) => {
    onCloseAll();
    onAddOtherWay(direction.routeId, how);
  };
  return (
    <TripLibrary
      key={direction.routeId}
      isPlayground={isPlayground}
      map={map}
      direction={direction}
      directions={saved.directions}
      hotspots={hotspots}
    >
      {(signboardLibrary, isBehind) => (
        <StudioRouteLineDetail
          ref={trip.tripDock}
          hidden={isBehind}
          height={trip.height}
          map={map}
          direction={direction}
          saved={saved}
          hotspots={hotspots}
          draw={draw}
          timeline={trip.timeline}
          canEdit={canEdit}
          opening={opening}
          signboardLibrary={signboardLibrary}
          deletes={deletes}
          onShow={(v) =>
            v.routeId === direction.routeId ? trip.switchTrip(v) : trip.otherRoute(v)
          }
          onAddOtherWay={handleAddOtherWay}
          clearOfOpen={clearOfOpen}
          onBack={trip.leaveTrip}
          onClose={onCloseAll}
        />
      )}
    </TripLibrary>
  );
}
