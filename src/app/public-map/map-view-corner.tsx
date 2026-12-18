import type { MapLibreMap } from 'maplibre-gl';

import { BASEMAPS } from '@/features/routes/map/basemap';
import { BASEMAP_THUMBNAILS } from '@/features/routes/map/basemap-thumbnails';
import { MapViewPill } from '@/features/routes/map/map-view-pill';

interface MapViewCornerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
}

/**
 * Where the public map's MapViewPill stands (4885:44805): at the top right on a phone, 24 down and
 * 16 in, under the open card's sheet, which slides over it; with the update card up, `--update-drop`
 * (the card's folded 76 and 12) further down. On a phone the place search bar spans the top, so
 * while it shows the pill stands 8 under it instead (`--search-drop`, which counts the update card
 * too); on a wider map the bar keeps to the left and the pill keeps its place. Where the card
 * floats (`@float:`, 4886:47571), at the bottom right, 12 over the LocatorButton: its 48 and the
 * 16 under it; and while the map's own filter stands over the LocatorButton (`data-map-filter`,
 * FilterOverLocate), 12 over that instead, its 48 and its 12 more: one even stack, pill, filter,
 * LocatorButton.
 */
export function MapViewCorner({ map, isMapLoaded }: MapViewCornerProps) {
  return (
    <div className="pointer-events-auto absolute top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--search-drop,var(--update-drop,0rem)))] right-[calc(1rem+env(safe-area-inset-right))] z-[5] @wide:top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--update-drop,0rem))] @float:top-auto @float:bottom-[calc(4.75rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))] @float:group-has-[[data-map-filter]]/map:bottom-[calc(8.5rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))]">
      <MapViewPill
        map={map}
        isMapLoaded={isMapLoaded}
        basemaps={BASEMAPS}
        thumbnails={BASEMAP_THUMBNAILS}
        labelsPlace="map"
      />
    </div>
  );
}
