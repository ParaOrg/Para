import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  isLibraryInPlace,
  RouteSignboardLibrary,
  useSignboardLibrary,
  type SignboardLibraryDoor,
} from '@/features/studio';

interface TripLibraryProps {
  /** The Playground is the map on show: the library draws on it and picks from it only then. */
  isPlayground: boolean;
  map: MapLibreMap | null;
  /** The direction on show, and every one on the map: the signboard library's. */
  direction: DirectionRow;
  directions: readonly DirectionRow[];
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'hotspots' | 'hotspotsAlong'>;
  /** The route's panel, `isBehind` one of the library's while that has its place. */
  children: (library: SignboardLibraryDoor, isBehind: boolean) => ReactNode;
}

/** A route's panel, and the signboard library opened from it. */
export function TripLibrary({
  isPlayground,
  map,
  direction,
  directions,
  hotspots,
  children,
}: TripLibraryProps) {
  const library = useSignboardLibrary();
  const { screen } = library;
  return (
    <>
      {children(library, isLibraryInPlace(screen))}
      {screen && (
        <RouteSignboardLibrary
          library={library}
          screen={screen}
          direction={direction}
          directions={directions}
          hotspots={hotspots.hotspots}
          hotspotsAlong={hotspots.hotspotsAlong}
          map={map}
          isMapItsOwn={isPlayground}
        />
      )}
    </>
  );
}
