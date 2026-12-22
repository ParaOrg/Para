import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { AREA_FILES, useAreas, type AreaLoaders } from './use-areas';
import { fitArea } from '../map/area-outline';
import type { Area, AreaOutlineGeometry } from '../published/area-file-schema';

/** The city or municipality outlined, and its outline as it loads. */
export interface Boundary {
  area: Area;
  outline: AreaOutlineGeometry | 'loading' | 'failed';
}

interface AreaBoundaryInputs {
  map: MapLibreMap | null;
  /** A barangay picked: the studio's search dot at its point. */
  onMark?: (at: LngLat) => void;
  load?: AreaLoaders;
}

/**
 * Area search, in the studio and on the public map: a pick takes the camera to the area's box. A
 * city or municipality is outlined, its outline read only now; a barangay gets the search's dot and
 * no outline. One area at a time: the next area picked takes the outline's place, and "Hide
 * boundary" takes it away. What a screen reader hears of it is `announcement`. The public map moves
 * its own camera, clear of its place card, and only outlines the area here (`show`).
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

  /** The area outlined, the camera left alone; a barangay has no outline, so the last one goes. */
  const show = (area: Area) => {
    if (area.kind !== 'barangay') {
      outline(area);
      return;
    }
    setBoundary(null);
    setAnnouncement('');
  };

  const areas = useAreas((area) => {
    fitArea(map, area.bbox);
    show(area);
    if (area.kind === 'barangay') onMark?.(area.label);
  }, load);

  return {
    areas,
    show,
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
