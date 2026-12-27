import type { MapLibreMap, PaddingOptions } from 'maplibre-gl';

import { bboxOf, type LngLat } from '@/shared/utils/geo';

import { clearOfTools, drawingPadding } from './draw-room';

interface FitOptions {
  maxZoom?: number;
  /** How long the camera takes, in milliseconds. */
  duration?: number;
  /** The drawing's sheet opens tall on a phone, as it does on what its line came from. */
  isSheetOpen?: boolean;
  /** Room on each side, where what stands over the map is not the drawing's panel. */
  padding?: PaddingOptions;
}

/** Takes the camera, at once unless told otherwise, to show the whole of a line a drawing starts from, beside its panel. */
export function fitToLine(
  map: MapLibreMap | null,
  line: readonly LngLat[],
  { maxZoom = 17, duration = 0, isSheetOpen, padding }: FitOptions = {},
): void {
  if (!map || line.length === 0) return;
  const [west, south, east, north] = bboxOf(line);
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    {
      padding: padding ? clearOfTools(map, padding) : drawingPadding(map, 80, isSheetOpen),
      maxZoom,
      duration,
    },
  );
}
