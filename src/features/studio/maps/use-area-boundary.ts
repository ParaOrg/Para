import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { fitArea } from '@/features/routes/map/area-outline';
import type { Area, AreaOutlineGeometry } from '@/features/routes/published/area-file-schema';
import { AREA_FILES, useAreas, type AreaLoaders } from '@/features/routes/search/use-areas';
import type { LngLat } from '@/shared/utils/geo';

/** The city or municipality outlined, and its outline as it loads. */
export interface Boundary {
  area: Area;
  outline: AreaOutlineGeometry | 'loading' | 'failed';
}

interface AreaBoundaryInputs {
  map: MapLibreMap | null;
  /** A barangay picked: the search's dot at its point. */
  onMark: (at: LngLat) => void;
  load?: AreaLoaders;
}

/**
 * Area search in the studio (the owner, 2026-12-15): a pick takes the camera to the area's box. A
 * city or municipality is outlined, its outline read only now; a barangay gets the search's dot and
 * no outline. One area at a time: the next area picked takes the outline's place, and "Hide
 * boundary" takes it away. What a screen reader hears of it is `announcement`.
 */
export function useAreaBoundary({ map, onMark, load = AREA_FILES }: AreaBoundaryInputs) {
  const [boundary, setBoundary] = useState<Boundary | null>(null);
  const [announcement, setAnnouncement] = useState('');

  // Kept only while the same area is still the one outlined: a later pick may have replaced it.
  const settle = (area: Area, outline: Boundary['outline']) =>
    setBoundary((now) => (now?.area.id === area.id ? { area, outline } : now));

  const outline = (area: Area) => {
    setBoundary({ area, outline: 'loading' });
    setAnnouncement(`Showing ${area.name}’s boundary.`);
    load.outline(area.id).then(
      (read) => settle(area, read),
      (error: unknown) => {
        console.warn('Area search could not read an outline.', error);
        settle(area, 'failed');
        setAnnouncement(`${area.name}’s boundary didn’t load.`);
      },
    );
  };

  const areas = useAreas((area) => {
    fitArea(map, area.bbox);
    if (area.kind !== 'barangay') {
      outline(area);
      return;
    }
    setBoundary(null);
    onMark(area.label);
  }, load);

  return {
    areas,
    /** What AreaBoundary draws and its handlers. */
    control: {
      boundary,
      announcement,
      onHide: () => {
        setBoundary(null);
        setAnnouncement('Boundary hidden.');
      },
      onRetry: () => {
        if (boundary) outline(boundary.area);
      },
    },
  };
}
