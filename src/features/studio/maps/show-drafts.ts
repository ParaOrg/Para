import type { MapLibreMap } from 'maplibre-gl';

import { APP_MOVE } from '@/features/routes/map/map-view';
import { FRAMED_SHARE } from '@/shared/ui/sheet-gesture';
import { bboxOf } from '@/shared/utils/geo';

import { readingPadding } from '../common/draw-room';
import { reviewLines } from '../data/review-geometry';
import type { DraftRow } from '../data/review-schema';

/** How close the camera comes to a draft that is small or one point on the map. */
const NEAREST_ZOOM = 16;
/** Between the drafts and the edges of the map, or of the panel over it. */
const MARGIN_PX = 64;

/** The camera onto these drafts whole, beside the panel their names stand in; nowhere with none on the map. */
export function showDrafts(map: MapLibreMap, drafts: readonly DraftRow[]): void {
  const points = drafts.flatMap(({ payload }) => reviewLines(payload).flat());
  if (points.length === 0) return;
  const [west, south, east, north] = bboxOf(points);
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    {
      padding: readingPadding(map, MARGIN_PX, FRAMED_SHARE),
      maxZoom: NEAREST_ZOOM,
      duration: 700,
      linear: true,
    },
    APP_MOVE,
  );
}
