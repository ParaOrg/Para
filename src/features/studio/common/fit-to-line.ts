import type { MapLibreMap } from 'maplibre-gl';

import { bboxOf, type LngLat } from '@/shared/utils/geo';

import { drawingPadding } from './draw-room';

interface FitOptions {
  maxZoom?: number;
  /** How long the camera takes, in milliseconds. */
  duration?: number;
  /** A route's panel stands over the map; a hotspot's beside it, where it takes none of it. */
  isPanelBeside?: boolean;
}

/** Takes the camera, at once unless told otherwise, to show the whole of a line a drawing starts from, beside its panel. */
export function fitToLine(
  map: MapLibreMap | null,
  line: readonly LngLat[],
  { maxZoom = 17, duration = 0, isPanelBeside = true }: FitOptions = {},
): void {
  if (!map || line.length === 0) return;
  const [west, south, east, north] = bboxOf(line);
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    { padding: isPanelBeside ? drawingPadding(map, 80) : 80, maxZoom, duration },
  );
}
