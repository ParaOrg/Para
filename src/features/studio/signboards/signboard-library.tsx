import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { CollectionWindow } from './collection-window';
import { useBackSteps } from './library-back';
import type { LibraryWay } from './library-way';
import { NewSignboard } from './new-signboard';
import { SignboardPage } from './signboard-page';
import { hotspotsOf } from './signboard-places';
import { routesListing } from './signboard-routes';
import { useCollectionView } from './use-collection-view';
import { useHeldTaps } from './use-hotspot-picking';
import { useLibraryFocus } from './use-library-focus';
import type { LibraryScreen, OpenLibrary } from './use-signboard-library';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import { useCitiesQuery } from '../data/use-cities-query';
import { useSignboardLibraryQuery } from '../data/use-signboard-library-query';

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
 * The signboard library: its boards by city in a window over the map (Figma 183:543); one of them,
 * or a new one, in a panel at the map's side (69:1690, 171:2434), its board over its hotspots on
 * the map. The window keeps its search and its city while a board is open in its place.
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
  const view = useCollectionView();
  useHeldTaps(map);
  useLibraryFocus(panelRef, library.openedFrom);
  useBackSteps(screen, library.back);

  const signboards = query.data?.isInPlace ? query.data.signboards : null;
  // A database without the library yet has nothing to list either.
  const isUnread = query.isError || query.data?.isInPlace === false;
  const inLibrary = signboards?.filter((s) => !s.isTakenOut) ?? [];
  const cities = useCitiesQuery(
    hotspotsOf(
      inLibrary.flatMap((s) => s.hotspotIds),
      hotspots,
    ).map((hotspot) => hotspot.point.coordinates),
  );
  const opened =
    screen.name === 'signboard' ? signboards?.find((s) => s.id === screen.signboardId) : undefined;
  const isListShown =
    !signboards || screen.name === 'list' || (screen.name === 'signboard' && !opened);
  // A phone's form covers the map, but for a strip.
  const canPickOnMap = !useIsPhoneScreen();

  return (
    <div ref={panelRef} data-testid="signboard-library" className="contents">
      {isListShown && isMapItsOwn && (
        <CollectionWindow
          signboards={signboards && inLibrary}
          onRetry={isUnread ? () => void query.refetch() : undefined}
          hotspots={hotspots}
          directions={directions}
          cities={cities}
          view={view}
          way={way}
          onOpen={library.openSignboard}
          onAdd={() => {
            view.setOpened(null);
            library.openNew();
          }}
          onClose={library.back}
        />
      )}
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
    </div>
  );
}
