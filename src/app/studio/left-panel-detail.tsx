import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  isPanelReachable,
  SignboardLibrary,
  useSignboardLibrary,
  type SignboardLibraryDoor,
} from '@/features/studio';
import { useEscape } from '@/shared/hooks/use-escape';

interface LeftPanelDetailProps {
  /** The left panel area's host, beside the map, hidden on the studio's other maps. */
  leftPanel: HTMLElement;
  /** The Playground is the map on show: the library draws on it and picks from it only then. */
  isPlayground: boolean;
  /** Escape's move: what a phone's sheet does with it (the trip's leaveTrip, a draft's close). */
  onLeave: () => void;
  map: MapLibreMap | null;
  /** The direction the detail shows, and every one on the map: the signboard library's. */
  direction: DirectionRow;
  directions: readonly DirectionRow[];
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'hotspots' | 'hotspotsAlong'>;
  children: (signboardLibrary: SignboardLibraryDoor) => ReactNode;
}

/**
 * A route line detail on a computer, in the left panel area beside the map, and the signboard
 * library over it. It is no sheet, so Escape is answered here, as a sheet answers it, the library
 * first. On the other maps the host is hidden and the detail waits, and under the credits or an
 * account dialog it is out of reach: their Escape is theirs (isPanelReachable).
 */
export function LeftPanelDetail({
  leftPanel,
  isPlayground,
  onLeave,
  map,
  direction,
  directions,
  hotspots,
  children,
}: LeftPanelDetailProps) {
  const library = useSignboardLibrary();
  const { screen } = library;
  const handleEscape = () => {
    if (!isPanelReachable(leftPanel)) return;
    if (screen) library.back();
    else onLeave();
  };
  useEscape(handleEscape);
  return createPortal(
    <>
      {/* Kept while the library stands over it: its scroll, and the button the focus goes back to. */}
      <div className={screen ? 'hidden' : 'contents'}>{children(library)}</div>
      {screen && (
        <div className="h-full w-96 shrink-0 shadow-bottom-sheet-top-shadow">
          <SignboardLibrary
            library={library}
            screen={screen}
            direction={direction}
            directions={directions}
            hotspots={hotspots.hotspots}
            hotspotsAlong={hotspots.hotspotsAlong}
            map={map}
            isMapItsOwn={isPlayground}
          />
        </div>
      )}
    </>,
    leftPanel,
  );
}
