import type { MapLibreMap } from 'maplibre-gl';
import { useRef, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { AREA_FILES, useAreas, type AreaLoaders } from './use-areas';
import { fitArea } from '../map/area-outline';
import type { Area, AreaOutlineGeometry } from '../published/area-file-schema';

/** The area picked, and its outline as it loads. */
export interface Boundary {
  area: Area;
  outline: AreaOutlineGeometry | 'loading' | 'failed';
}

/** Only a city's or a municipality's outline is drawn on the map. */
const isDrawn = (area: Area) => area.kind !== 'barangay';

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
 * its own camera, clear of its place card, and only has the area's outline read here (`show`): a
 * barangay's too, never drawn, for what its card lists inside it.
 */
export function useAreaBoundary({ map, onMark, load = AREA_FILES }: AreaBoundaryInputs) {
  const [boundary, setBoundary] = useState<Boundary | null>(null);
  const [announcement, setAnnouncement] = useState('');

  // The last request, or what let it go: an earlier one that ends late changes and says nothing.
  const asked = useRef(0);

  /** The area's outline read, and drawn if it is one that is; the camera is left alone. */
  const show = (area: Area) => {
    asked.current += 1;
    const own = asked.current;
    setBoundary({ area, outline: 'loading' });
    setAnnouncement(isDrawn(area) ? `Showing ${area.name}’s boundary.` : '');
    load.outline(area.id).then(
      (outline) => {
        if (own === asked.current) setBoundary({ area, outline });
      },
      (error: unknown) => {
        console.warn('Area search could not read an outline.', error);
        if (own !== asked.current) return;
        setBoundary({ area, outline: 'failed' });
        if (isDrawn(area)) setAnnouncement(`${area.name}’s boundary didn’t load.`);
      },
    );
  };

  const letGo = (said: string) => {
    asked.current += 1;
    setBoundary(null);
    setAnnouncement(said);
  };

  const areas = useAreas((area) => {
    fitArea(map, area.bbox);
    if (isDrawn(area)) {
      show(area);
      return;
    }
    letGo('');
    onMark?.(area.label);
  }, load);

  return {
    areas,
    show,
    /** The last area shown, drawn or not: what its place card lists by. */
    boundary,
    /** What AreaBoundary draws and its handlers. */
    control: {
      boundary: boundary && isDrawn(boundary.area) ? boundary : null,
      announcement,
      onHide: () => letGo('Boundary hidden.'),
      onRetry: () => {
        if (boundary) show(boundary.area);
      },
    },
  };
}
