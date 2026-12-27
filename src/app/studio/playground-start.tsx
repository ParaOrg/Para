import type { MapLibreMap } from 'maplibre-gl';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  isLibraryInPlace,
  NewMenu,
  SignboardLibrary,
  StartHere,
  type RouteStarts,
  type useAuthFlow,
  type useDrawing,
  useDraftsOnMap,
  useSignboardLibrary,
} from '@/features/studio';

interface PlaygroundStartProps {
  map: MapLibreMap | null;
  auth: ReturnType<typeof useAuthFlow>;
  draw: ReturnType<typeof useDrawing>;
  /** The start pickers, shared with "+ Add route" (useRouteStarts). */
  starts: RouteStarts;
  /** Opens the drafts by name (DraftsPanel), or puts them away for the signboards. */
  onDraftListOpenChange: (isOpen: boolean) => void;
  /** A route's card is open, or a draft's: the signboards give way to it. */
  isCardOpen: boolean;
  /** The Playground is the map on show, not another over it. */
  isPlayground: boolean;
  /** What the signboard library lists of the map: its routes and its hotspots. */
  directions: readonly DirectionRow[];
  hotspots: HotspotRow[];
  isNewMenuOpen: boolean;
  onNewMenuOpenChange: (isOpen: boolean) => void;
}

/**
 * New, Drafts and Signboards over the Playground's map. Drawing needs no account; saving does, and
 * asks for it at Done. Drafts lists the drafts and brings them, which the map draws, into view.
 * Signboards opens the library over them; it closes with them, as a line is drawn.
 */
export function PlaygroundStart({
  map,
  auth,
  draw,
  starts,
  onDraftListOpenChange,
  isCardOpen,
  isPlayground,
  directions,
  hotspots,
  isNewMenuOpen,
  onNewMenuOpenChange,
}: PlaygroundStartProps) {
  const { osm, oldPara } = starts;
  const drafts = useDraftsOnMap(map, auth.isSignedIn);
  const library = useSignboardLibrary();
  // A route opened from the search has the place the library stands in.
  if (isCardOpen && library.screen) library.close();
  const handleShowDrafts = () => {
    drafts.showAll();
    onDraftListOpenChange(true);
  };
  const handleShowSignboards = () => {
    onDraftListOpenChange(false);
    library.openAll();
  };
  const handleNewSignboard = () => {
    onDraftListOpenChange(false);
    library.openNewOverList();
  };
  return (
    <>
      <StartHere
        isReady={!!map}
        isSignedIn={auth.isSignedIn}
        draftCount={drafts.count}
        onShowDrafts={handleShowDrafts}
        onShowSignboards={handleShowSignboards}
        isAway={isLibraryInPlace(library.screen)}
        onSignIn={auth.openSignIn}
      >
        <NewMenu
          isReady={!!map}
          isOpen={isNewMenuOpen}
          onOpenChange={onNewMenuOpenChange}
          onNewRoute={() => draw.start()}
          onNewFromOsm={() => {
            oldPara.closePicker();
            osm.openPicker();
          }}
          onNewFromOldPara={() => {
            osm.closePicker();
            oldPara.openPicker();
          }}
          onNewHotspot={(kind) => draw.startArea(kind)}
          onNewSignboard={auth.isSignedIn ? handleNewSignboard : undefined}
        />
      </StartHere>
      {auth.isSignedIn && library.screen && (
        <SignboardLibrary
          library={library}
          screen={library.screen}
          directions={directions}
          hotspots={hotspots}
          map={map}
          isMapItsOwn={isPlayground}
        />
      )}
    </>
  );
}
