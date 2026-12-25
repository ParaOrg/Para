import type { Session } from '@supabase/supabase-js';
import type { MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  NewMenu,
  DrawToolbar,
  SaveToasts,
  StudioDrafts,
  ContributionHint,
  OsmRouteStartTools,
  OldParaRouteStartTools,
  type RouteStarts,
  type useAuthFlow,
  type useContributionStart,
  type useDrawing,
  type useSaveFlow,
  type useSaveTarget,
  useStudioView,
} from '@/features/studio';

interface PlaygroundToolsProps {
  map: MapLibreMap | null;
  /** A draft tapped on the map, opened to read first (useOpenDraft). */
  onOpenDraft: ComponentProps<typeof StudioDrafts>['onOpenDraft'];
  session: Session | null;
  auth: ReturnType<typeof useAuthFlow>;
  draw: ReturnType<typeof useDrawing>;
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  saveFlow: ReturnType<typeof useSaveFlow>;
  /** The start pickers, shared with "+ Add route" (useRouteStarts). */
  starts: RouteStarts;
  contribution: ReturnType<typeof useContributionStart>;
  extendEnds: ReturnType<typeof useSaveTarget>['extendEnds'];
  isPlayground: boolean;
  isChoosing: boolean;
  isNewMenuOpen: boolean;
  onNewMenuOpenChange: (isOpen: boolean) => void;
  /** The drawing's form stands beside the map. */
  isBeside: boolean;
  /** Done on the strip, where there is no form beside the map yet: it opens the form. */
  onDone: () => void;
}

/**
 * The Playground's tools over the map: the drafts on the map, an upload's hint, the toast, and
 * the drawing's toolbar or the New +.
 */
export function PlaygroundTools({
  map,
  session,
  auth,
  draw,
  saved,
  hotspots,
  saveFlow,
  starts,
  contribution,
  extendEnds,
  isPlayground,
  isChoosing,
  isNewMenuOpen,
  onNewMenuOpenChange,
  isBeside,
  onDone,
  onOpenDraft,
}: PlaygroundToolsProps) {
  const { isSignedIn, isAccountDialogOpen } = auth;
  const { isSaving, toast, setToast } = saveFlow;
  const { osm: osmStart, oldPara: oldParaStart } = starts;
  // A page over the map (the OSM routes page) takes the keys: the drawing under it must not.
  const isCovered = useStudioView() !== 'map';
  // Nothing stays selected under the form, as nothing does beside it (useFinish).
  const handleDoneOverMap = () => {
    draw.select(null);
    onDone();
  };

  return (
    <>
      {isPlayground && isSignedIn && !draw.drawing && !isSaving && !isAccountDialogOpen && (
        <StudioDrafts
          key={session?.user.id}
          map={map}
          onOpenDraft={onOpenDraft}
          onApproved={() => void Promise.all([saved.reload(), hotspots.reload()])}
        />
      )}

      {contribution.source && (
        <ContributionHint source={contribution.source} onForget={contribution.forget} />
      )}

      <OsmRouteStartTools
        map={map}
        osmStart={osmStart}
        isDrawing={draw.drawing}
        setNotice={saveFlow.setNotice}
      />
      <OldParaRouteStartTools map={map} oldParaStart={oldParaStart} isDrawing={draw.drawing} />

      <SaveToasts toast={toast} onDismiss={() => setToast(null)} />

      {draw.drawing ? (
        <DrawToolbar
          draw={draw}
          onDone={isBeside ? (draw.area ? undefined : draw.finish) : handleDoneOverMap}
          isBeside={isBeside}
          keys={
            isPlayground &&
            !isCovered &&
            // A form out of the way for an entry point's tap leaves the map its keys.
            (!isSaving || draw.entryPoints.isPlacing) &&
            !isAccountDialogOpen
          }
          ends={extendEnds}
        />
      ) : isChoosing ? null : (
        /*
          Drawing needs no account; saving does, and asks for it at Done. Not
          while the route list is open: under 1024 px wide the list docks
          along the bottom, and these would stand on its corner.
        */
        <NewMenu
          isReady={!!map}
          isOpen={isNewMenuOpen}
          onOpenChange={onNewMenuOpenChange}
          onNewRoute={() => draw.start()}
          onNewFromOsm={() => {
            oldParaStart.closePicker();
            osmStart.openPicker();
          }}
          onNewFromOldPara={() => {
            osmStart.closePicker();
            oldParaStart.openPicker();
          }}
          onNewHotspot={(kind) => draw.startArea(kind)}
        />
      )}
    </>
  );
}
