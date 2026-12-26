import type { MapLibreMap } from 'maplibre-gl';

import {
  NewMenu,
  StartHere,
  type RouteStarts,
  type useAuthFlow,
  type useDrawing,
  useDraftsOnMap,
  type useSaveFlow,
} from '@/features/studio';

interface PlaygroundStartProps {
  map: MapLibreMap | null;
  auth: ReturnType<typeof useAuthFlow>;
  draw: ReturnType<typeof useDrawing>;
  /** The start pickers, shared with "+ Add route" (useRouteStarts). */
  starts: RouteStarts;
  setNotice: ReturnType<typeof useSaveFlow>['setNotice'];
  isNewMenuOpen: boolean;
  onNewMenuOpenChange: (isOpen: boolean) => void;
}

/**
 * New and Drafts over the Playground's map. Drawing needs no account; saving does, and asks for it
 * at Done. Drafts brings the drafts, which the map draws, into view.
 */
export function PlaygroundStart({
  map,
  auth,
  draw,
  starts,
  setNotice,
  isNewMenuOpen,
  onNewMenuOpenChange,
}: PlaygroundStartProps) {
  const { osm, oldPara } = starts;
  const drafts = useDraftsOnMap(map, auth.isSignedIn);
  const handleShowDrafts = () => {
    if (!drafts.showAll()) setNotice({ kind: 'success', text: 'No drafts on the map yet.' });
  };
  return (
    <StartHere
      isReady={!!map}
      isSignedIn={auth.isSignedIn}
      draftCount={drafts.count}
      onShowDrafts={handleShowDrafts}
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
      />
    </StartHere>
  );
}
