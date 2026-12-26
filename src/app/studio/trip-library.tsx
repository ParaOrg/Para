import type { MapLibreMap } from 'maplibre-gl';
import { useRef, type ReactNode } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  FullScreenLibrary,
  isPanelReachable,
  SignboardLibrary,
  useIsWideScreen,
  useSignboardLibrary,
  type SignboardLibraryDoor,
} from '@/features/studio';
import { useEscape } from '@/shared/hooks/use-escape';

interface TripLibraryProps {
  /** The Playground is the map on show: the library draws on it and picks from it only then. */
  isPlayground: boolean;
  map: MapLibreMap | null;
  /** The direction on show, and every one on the map: the signboard library's. */
  direction: DirectionRow;
  directions: readonly DirectionRow[];
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'hotspots' | 'hotspotsAlong'>;
  /** The route's panel, `isBehind` the library while that is open beside the map. */
  children: (library: SignboardLibraryDoor, isBehind: boolean) => ReactNode;
}

/**
 * A route's panel and the signboard library opened from it: down the map's left on a computer, in
 * the panel's place, and over the whole screen on a tablet and a phone. Beside the map it is no
 * dialog, so Escape is answered here, one screen back, unless the library is out of reach.
 */
export function TripLibrary({
  isPlayground,
  map,
  direction,
  directions,
  hotspots,
  children,
}: TripLibraryProps) {
  const library = useSignboardLibrary();
  const isWideScreen = useIsWideScreen();
  const panelRef = useRef<HTMLDivElement>(null);
  const { screen } = library;
  const isBeside = !!screen && isWideScreen;
  useEscape(() => {
    if (isPanelReachable(panelRef.current)) library.back();
  }, isBeside);
  const shared = {
    library,
    direction,
    directions,
    hotspots: hotspots.hotspots,
    hotspotsAlong: hotspots.hotspotsAlong,
  };
  return (
    <>
      {children(library, isBeside)}
      {screen && !isWideScreen && <FullScreenLibrary {...shared} screen={screen} />}
      {screen && isWideScreen && (
        <div
          ref={panelRef}
          data-floats="card"
          data-testid="library-beside"
          className="absolute bottom-4 z-30 overflow-hidden"
        >
          <SignboardLibrary {...shared} screen={screen} map={map} isMapItsOwn={isPlayground} />
        </div>
      )}
    </>
  );
}
