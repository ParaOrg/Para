import type { MapLibreMap, PaddingOptions } from 'maplibre-gl';

import { bboxOf, type LngLat } from '@/shared/utils/geo';

/** Clear of the map's edges, where nothing stands over the map. */
const MARGIN_PX = 80;

/**
 * Takes the camera, at once, to show the whole of a line a drawing starts from. `padding`: more
 * room on the sides a panel covers.
 */
export function fitToLine(
  map: MapLibreMap | null,
  line: readonly LngLat[],
  padding: number | PaddingOptions = MARGIN_PX,
): void {
  if (line.length === 0) return;
  const [west, south, east, north] = bboxOf(line);
  map?.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    { padding, maxZoom: 17, duration: 0 },
  );
}
