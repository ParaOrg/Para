import type { MapLibreMap } from 'maplibre-gl';

import { BASEMAPS } from '@/features/routes/map/basemap';
import { BASEMAP_THUMBNAILS } from '@/features/routes/map/basemap-thumbnails';
import { MapViewPill } from '@/features/routes/map/map-view-pill';

import type { PublicMapCredits } from './use-public-map-credits';

interface MapViewCornerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  /** The map's credits: the Map Style card's last row, until they are back in MapLibre's corner. */
  credits: PublicMapCredits;
}

/**
 * Where the public map's MapViewPill stands (4885:44805): at the top right on a phone, 24 down and
 * 16 in, under the open card's sheet, which slides over it; with the update card up, `--update-drop`
 * (the card's folded 76 and 12) further down. Where the card
 * floats (`@float:`, 4886:47571), at the bottom right, 12 over the LocatorButton: its 48 and the
 * 16 under it; and while the map's own filter stands over the LocatorButton (`data-map-filter`,
 * FilterOverLocate), 12 over that instead, its 48 and its 12 more: one even stack, pill, filter,
 * LocatorButton.
 */
export function MapViewCorner({ map, isMapLoaded, credits }: MapViewCornerProps) {
  return (
    <div className="pointer-events-auto absolute top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--update-drop,0rem))] right-[calc(1rem+env(safe-area-inset-right))] z-[5] @wide:top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--update-drop,0rem))] @float:top-auto @float:bottom-[calc(4.75rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))] @float:group-has-[[data-map-filter]]/map:bottom-[calc(8.5rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))]">
      <MapViewPill
        map={map}
        isMapLoaded={isMapLoaded}
        basemaps={BASEMAPS}
        thumbnails={BASEMAP_THUMBNAILS}
        labelsPlace="map"
        credits={
          credits.isInCorner
            ? undefined
            : {
                onOpen: credits.open,
                buttonRef: credits.buttonRef,
                onCardMissing: credits.handleStyleCardMissing,
              }
        }
      />
    </div>
  );
}
