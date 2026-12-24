import type { MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { useEffect } from 'react';

import { applyBasemap, BASEMAPS, readBasemap, type Basemap } from '@/features/routes/map/basemap';
import { areDressingsLoaded, loadDressings } from '@/features/routes/map/dressings-loader';
import { readLocationLabels } from '@/features/routes/map/location-labels';

/** The mark a contributor map's opening style carries when it was made before its dressings came. */
const UNDRESSED = 'para:undressed';

/**
 * The style a contributor map is made with (MAKE_STYLE), marked when its design has a dressing
 * and the dressings' chunk had not come as it was built: the one style useLateDressings catches up.
 */
export function withUndressedMark(
  b: Basemap,
  style: StyleSpecification | string,
): StyleSpecification | string {
  if (typeof style === 'string' || !b.dressing || areDressingsLoaded()) return style;
  const metadata =
    typeof style.metadata === 'object' && style.metadata !== null ? style.metadata : {};
  return { ...style, metadata: { ...metadata, [UNDRESSED]: true } };
}

function isMadeUndressed(map: MapLibreMap): boolean {
  // No style while the phone has taken the map's WebGL context.
  const metadata = map.getStyle()?.metadata;
  return typeof metadata === 'object' && metadata !== null && UNDRESSED in metadata;
}

/**
 * A map made undressed (withUndressedMark) has its design set again once its dressings' chunk
 * comes, through the design switch's own path (applyBasemap), which carries the trail, the routes
 * and the camera across: Monochrome's name tiers and Coloured's palette are in the chunk. The design
 * and labels are read from storage as it is applied, where the page's own switch writes them before
 * it applies its own (use-map-style-card.ts): a switch made meanwhile is the one set, and of two
 * setStyle calls MapLibre keeps the last. A map made once the chunk is here is never set again.
 */
export function useLateDressings(map: MapLibreMap | null, isMapLoaded: boolean): void {
  useEffect(() => {
    if (!map || !isMapLoaded || !isMadeUndressed(map)) return;
    let isGone = false;
    void loadDressings().then(() => {
      if (isGone || !areDressingsLoaded()) return;
      applyBasemap(map, readBasemap(BASEMAPS), readLocationLabels('contribute'));
    });
    return () => {
      isGone = true;
    };
  }, [map, isMapLoaded]);
}
