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
import type { WaySwitch } from './signboard-way-switch';
import { useHeldTaps } from './use-hotspot-picking';
import { useLibraryFocus } from './use-library-focus';
import type { LibraryScreen, OpenLibrary } from './use-signboard-library';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import type { Signboard } from '../data/signboard-library-read';
import { useSignboardLibraryQuery } from '../data/use-signboard-library-query';

/** What the library does for the way a route's card has on show (RouteSignboardLibrary). */
export interface LibraryWay {
  /** A signboard's switch for the way; null while its list can't be changed. */
  switchOf: (signboard: Signboard) => WaySwitch | null;
  /** Switches a board on for the way whose card asked for one. */
  switchOn: (signboard: Pick<Signboard, 'fileName' | 'fileNames'>) => void;
}

export interface SignboardLibraryProps {
  library: OpenLibrary;
  screen: LibraryScreen;
  /** Opened from a route's card, the way it has on show; nothing to switch without one. */
  way?: LibraryWay;
  /** Every direction on the map: which routes list a signboard. */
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
 * The signboard library (Figma 69:765 to 69:1957, 171:2091): its list, one signboard, or a new one,
 * in the place of the route panel it was opened from, or on its own from the map's corner. The
 * boards on show stand over their hotspots on the map. The list keeps its search while a signboard
 * is open over it.
 */
export function SignboardLibrary({
  library,
  screen,
  way,
  directions,
  hotspots,
  map,
  isMapItsOwn = true,
}: SignboardLibraryProps) {
  const ownMap = isMapItsOwn ? map : null;
  const panelRef = useRef<HTMLDivElement>(null);
  const query = useSignboardLibraryQuery();
  useHeldTaps(map);
  useLibraryFocus(panelRef, screen, library.openedFrom);
  useBackSteps(screen, library.back);

  const signboards = query.data?.isInPlace ? query.data.signboards : null;
  // A database without the library yet has nothing to list either.
  const isUnread = query.isError || query.data?.isInPlace === false;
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
        onRetry={isUnread ? () => void query.refetch() : undefined}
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
          way={way?.switchOf(opened) ?? null}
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
            if (library.isFromCard) way?.switchOn({ fileName, fileNames: [fileName] });
            library.back();
          }}
          onUse={(signboard) => {
            if (library.isFromCard) {
              way?.switchOn(signboard);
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
