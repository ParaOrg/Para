import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { bboxOf, type LngLat } from '@/shared/utils/geo';

/** Whether the map shows the whole of these lines where it rests now. */
export function useIsInView(
  map: MapLibreMap | null,
  lines: readonly (readonly LngLat[])[],
): boolean {
  const points = lines.flat();
  const box = points.length > 0 ? bboxOf(points) : null;
  const [west, south, east, north] = box ?? [];
  const [isInView, setIsInView] = useState(false);
  // Syncs with the camera, by the box's numbers: the lines are new arrays every render.
  useEffect(() => {
    if (!map || west === undefined || south === undefined || east === undefined) return;
    if (north === undefined) return;
    const read = () => {
      const bounds = map.getBounds();
      setIsInView(bounds.contains([west, south]) && bounds.contains([east, north]));
    };
    read();
    map.on('moveend', read);
    return () => {
      map.off('moveend', read);
    };
  }, [map, west, south, east, north]);
  return isInView && box !== null;
}
