import type { Session } from '@supabase/supabase-js';
import type { MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  DrawToolbar,
  saveMessage,
  RouteNameHint,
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
  useMessage,
  useStudioView,
} from '@/features/studio';

import { PlaygroundStart } from './playground-start';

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
 * The Playground's tools over the map: the drafts on the map, an upload's hint, and the
 * drawing's toolbar or New and Drafts; what a save says goes to the studio's messages.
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
  const { isSaving, toast, setNotice } = saveFlow;
  const { osm: osmStart, oldPara: oldParaStart } = starts;
  // A page over the map (the OSM routes page) takes the keys: the drawing under it must not.
  const isCovered = useStudioView() !== 'map';
  useMessage(
    'save',
    saveMessage(toast, () => setNotice(null)),
    toast,
  );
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

      {isPlayground && !draw.drawing && !isChoosing && (
        <RouteNameHint map={map} directions={saved.directions} />
      )}

      {contribution.source && (
        <ContributionHint source={contribution.source} onForget={contribution.forget} />
      )}

      <OsmRouteStartTools
        map={map}
        osmStart={osmStart}
        isDrawing={draw.drawing}
        setNotice={setNotice}
      />
      <OldParaRouteStartTools map={map} oldParaStart={oldParaStart} isDrawing={draw.drawing} />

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
      ) : isChoosing || hotspots.selected ? null : (
        // Not over a card: the route list docks along the foot under 1024 px, and a hotspot's
        // card stands in this corner.
        <PlaygroundStart
          map={map}
          auth={auth}
          draw={draw}
          starts={starts}
          setNotice={setNotice}
          isNewMenuOpen={isNewMenuOpen}
          onNewMenuOpenChange={onNewMenuOpenChange}
        />
      )}
    </>
  );
}
