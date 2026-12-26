import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { useBackSteps } from './library-back';
import { LibraryMarks } from './library-marks';
import { LibrarySheet } from './library-sheet';
import { NewSignboard } from './new-signboard';
import { SignboardPage } from './signboard-page';
import { routesListing } from './signboard-routes';
import { useDirectionSignboards, type MapHotspots } from './use-direction-signboards';
import { useHeldTaps } from './use-hotspot-picking';
import { useLibraryFocus } from './use-library-focus';
import type { LibraryScreen, OpenLibrary } from './use-signboard-library';
import { waySwitches } from './way-switch';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import type { Signboard } from '../data/signboard-library-read';
import { useSignboardLibraryQuery } from '../data/use-signboard-library-query';

export interface SignboardLibraryProps extends Pick<MapHotspots, 'hotspotsAlong'> {
  library: OpenLibrary;
  screen: LibraryScreen;
  /** The way the route card has on show: what a signboard is switched on for. */
  direction: DirectionRow;
  /** Every direction on the map, the way's own among them. */
  directions: readonly DirectionRow[];
  hotspots: HotspotRow[];
  map: MapLibreMap | null;
  /**
   * False while another of the studio's maps (Contributors) shows on that one map: the library
   * waits out of sight, and its marks and its picking with it.
   */
  isMapItsOwn?: boolean;
}

/**
 * The signboard library (Figma 69:765 to 69:1957), in the place of the route panel it was opened
 * from: its list, one signboard, or a new one. The boards on show stand over their hotspots on the
 * map. The list keeps its search while a signboard is open over it.
 */
export function SignboardLibrary({
  library,
  screen,
  direction,
  directions,
  hotspots,
  hotspotsAlong,
  map,
  isMapItsOwn = true,
}: SignboardLibraryProps) {
  const ownMap = isMapItsOwn ? map : null;
  const panelRef = useRef<HTMLDivElement>(null);
  const query = useSignboardLibraryQuery();
  const boards = useDirectionSignboards(direction, { hotspots, hotspotsAlong }, library);
  const wayOf = waySwitches(boards, direction, directions, library.refusal);
  useHeldTaps(map);
  useLibraryFocus(panelRef, screen, library.openedFrom);
  useBackSteps(screen, library.back);

  /** Switches a board on for the way whose card asked for one; not possible, the card says so. */
  const switchOnCard = (signboard: Pick<Signboard, 'fileName' | 'fileNames'>) => {
    if (boards.status === 'ready' && boards.lockedReason === null) boards.switchOn(signboard);
    else
      library.setRefusal({
        directionId: direction.id,
        fileNames: signboard.fileNames,
        text: `It is in the library, but it was not switched on. ${
          boards.status === 'ready'
            ? boards.lockedReason
            : 'This route’s signboards were not read yet. Switch it on from All signboards.'
        }`,
      });
  };

  const signboards = query.data?.isInPlace ? query.data.signboards : null;
  const inLibrary = signboards?.filter((s) => !s.isTakenOut) ?? [];
  const opened =
    screen.name === 'signboard' ? signboards?.find((s) => s.id === screen.signboardId) : undefined;
  const isListShown =
    !signboards || screen.name === 'list' || (screen.name === 'signboard' && !opened);
  // A phone's form covers the map, but for a strip.
  const canPickOnMap = !useIsPhoneScreen();

  return (
    <div ref={panelRef} data-testid="signboard-library" className="contents">
      <LibrarySheet
        signboards={signboards && inLibrary}
        onRetry={query.isError ? () => void query.refetch() : undefined}
        hotspots={hotspots}
        directions={directions}
        hidden={!isListShown}
        onOpen={library.openSignboard}
        onAdd={library.openNew}
        onBack={library.back}
      />
      {opened && (
        <SignboardPage
          key={opened.id}
          signboard={opened}
          hotspots={hotspots}
          map={ownMap}
          canPickOnMap={canPickOnMap}
          routes={routesListing(opened, directions)}
          way={wayOf(opened)}
          onDone={library.back}
        />
      )}
      {signboards && screen.name === 'new' && (
        <NewSignboard
          signboards={signboards}
          hotspots={hotspots}
          map={ownMap}
          canPickOnMap={canPickOnMap}
          routesOf={(signboard) => routesListing(signboard, directions).length}
          onSaved={(fileName) => {
            if (library.isFromCard) switchOnCard({ fileName, fileNames: [fileName] });
            library.back();
          }}
          onUse={(signboard) => {
            if (library.isFromCard) {
              switchOnCard(signboard);
              library.back();
            } else library.replaceWith(signboard.id);
          }}
          onBack={library.back}
        />
      )}
      {ownMap && isListShown && (
        <LibraryMarks map={ownMap} signboards={inLibrary} hotspots={hotspots} />
      )}
    </div>
  );
}
