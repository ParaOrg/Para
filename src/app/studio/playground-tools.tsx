import type { Session } from '@supabase/supabase-js';
import type { MapLibreMap } from 'maplibre-gl';
import { useState, type ComponentProps } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  DrawToolbar,
  DrawnFrom,
  LINE_SOURCE_HINT,
  saveMessage,
  RouteNameHint,
  StudioDrafts,
  ContributionHint,
  OsmRouteStartTools,
  OldParaRouteStartTools,
  type DrawPanels,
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
  /** A route's or a hotspot's card is open, or a draft's. */
  isCardOpen: boolean;
  /** Where the drawing's form stands, and Done's way to it. */
  panels: DrawPanels;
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
  isCardOpen,
  panels,
  onOpenDraft,
}: PlaygroundToolsProps) {
  const { isSignedIn, isAccountDialogOpen } = auth;
  const { isSaving, toast, setNotice } = saveFlow;
  const { osm: osmStart, oldPara: oldParaStart } = starts;
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isDraftListOpen, setIsDraftListOpen] = useState(false);
  // A page over the map (the OSM routes page) takes the keys: the drawing under it must not.
  const isCovered = useStudioView() !== 'map';
  useMessage(
    'save',
    saveMessage(toast, () => setNotice(null)),
    toast,
  );

  return (
    <>
      {isPlayground && isSignedIn && !draw.drawing && !isSaving && !isAccountDialogOpen && (
        <StudioDrafts
          key={session?.user.id}
          map={map}
          hotspots={hotspots.hotspots}
          onOpenDraft={onOpenDraft}
          onApproved={() => void Promise.all([saved.reload(), hotspots.reload()])}
          isListOpen={isDraftListOpen}
          isCardOpen={isCardOpen || osmStart.isPickerOpen || oldParaStart.isPickerOpen}
          onListClose={() => setIsDraftListOpen(false)}
        />
      )}

      {isPlayground && !draw.drawing && !isChoosing && (
        <RouteNameHint map={map} directions={saved.directions} />
      )}

      {/* A line's is in its form (DrawnFromRecordingForm). */}
      {contribution.source?.kind === 'hintuan' && (
        <ContributionHint onForget={contribution.forget} />
      )}

      <OsmRouteStartTools
        map={map}
        osmStart={osmStart}
        isDrawing={draw.drawing}
        setNotice={setNotice}
      />
      <OldParaRouteStartTools map={map} oldParaStart={oldParaStart} isDrawing={draw.drawing} />
      {/* The drawing's panel says it; signed out there is none. */}
      {draw.drawing && !panels.hasPanel && starts.isFromRoute && (
        <div className={LINE_SOURCE_HINT}>
          <DrawnFrom starts={starts} draw={draw} />
        </div>
      )}

      {draw.drawing ? (
        <DrawToolbar
          draw={draw}
          onDone={panels.isBoxAtDetails ? undefined : panels.onDone}
          isBeside={panels.hasPanel}
          isAway={panels.isStripAway}
          keys={isPlayground && !isCovered && !isAccountDialogOpen}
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
          onOpenDrafts={() => setIsDraftListOpen(true)}
          isNewMenuOpen={isNewMenuOpen}
          onNewMenuOpenChange={setIsNewMenuOpen}
        />
      )}
    </>
  );
}
