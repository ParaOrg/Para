import type { MapLibreMap } from 'maplibre-gl';

import { overview } from '@/features/routes/map/use-overviews';
import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import { fitToLine, ownOverview, type DraftTrip, type useDrawing } from '@/features/studio';

interface WorkshopOverviewOptions {
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  directions: readonly DirectionRow[];
  routeCards: RouteCardsState<DirectionRow, HotspotRow>;
  /** An approved route is open, or a list of them. */
  isRouteOpen: boolean;
  draftTrip: DraftTrip | null;
}

/**
 * The map's Overview tool: the camera onto the recording, the drawing or the route that is open,
 * clear of its card; with none of them, onto every saved route.
 */
export function useWorkshopOverview({
  map,
  draw,
  directions,
  routeCards: { cards, camera },
  isRouteOpen,
  draftTrip,
}: WorkshopOverviewOptions): () => void {
  return () => {
    if (!map) return;
    const sheet = camera.openSheet();
    const own = ownOverview();
    if (own) own();
    else if (draw.controlPoints.length > 1)
      fitToLine(map, draw.controlPoints, { maxZoom: 16, duration: 700 });
    else if (isRouteOpen) camera.overviewButton.go();
    else if (draftTrip) overview(map, [directionLine(draftTrip.direction)], sheet, cards.snap);
    else overview(map, directions.map(directionLine), sheet, cards.snap);
  };
}
