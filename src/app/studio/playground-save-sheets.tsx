import type { MapLibreMap } from 'maplibre-gl';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  DrawnFromRecordingForm,
  DrawnFrom,
  ExtendPanel,
  LineSourceContext,
  SaveSourceContext,
  StudioSaveSheets,
  placesToCheck,
  type DrawPanels,
  type RouteStarts,
  type useContributionStart,
  type useDrawing,
  type useSaveFlow,
  type useSaveTarget,
} from '@/features/studio';

interface PlaygroundSaveSheetsProps {
  isPlayground: boolean;
  map: MapLibreMap | null;
  /** Where the drawing's form stands (StudioSaveSheets). */
  panels: DrawPanels;
  draw: ReturnType<typeof useDrawing>;
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  target: ReturnType<typeof useSaveTarget>;
  saveFlow: ReturnType<typeof useSaveFlow>;
  contribution: ReturnType<typeof useContributionStart>;
  /** A drawing begun from another route's line; an OSM route's save links the two. */
  starts: RouteStarts;
  /** Hotspots that are drafts only, which the sidebar opens as it does approved ones. */
  draftHotspots: readonly HotspotRow[];
}

/**
 * The Playground's save sheets, out of the page's reach, not unmounted, on the
 * other maps. A save is refused when the upload its drawing began from is no longer available, and
 * records which uploads, or which OSM route, its drawing came from.
 */
export function PlaygroundSaveSheets({
  isPlayground,
  map,
  panels,
  draw,
  saved,
  hotspots,
  target,
  saveFlow,
  contribution,
  starts,
  draftHotspots,
}: PlaygroundSaveSheetsProps) {
  const { onDrafted, onPublished, onUnpublished, onDiscarded } = saveFlow;
  const lineSource = starts.isFromRoute
    ? { section: <DrawnFrom starts={starts} draw={draw} />, toCheck: placesToCheck(starts) }
    : null;

  return (
    <div inert={!isPlayground} className={isPlayground ? 'contents' : 'hidden'}>
      <SaveSourceContext value={contribution.saveSource}>
        {panels.isExtending && (
          <ExtendPanel draw={draw} ends={target.extendEnds} isPhone={panels.isPhone} />
        )}
        <DrawnFromRecordingForm source={contribution.source} onForget={contribution.forget}>
          <LineSourceContext value={lineSource}>
            <StudioSaveSheets
              map={map}
              panels={panels}
              draw={draw}
              saved={saved}
              hotspots={hotspots}
              target={target}
              isWhole={starts.isWhole}
              onStartFrom={starts.startInstead}
              draftHotspots={draftHotspots}
              onDrafted={(routeId) => {
                if (routeId) void starts.osm.recordSaved(routeId);
                onDrafted();
              }}
              onUnpublished={onUnpublished}
              onDiscarded={onDiscarded}
              onPublished={(routeId) => {
                if (routeId) void starts.osm.recordSaved(routeId);
                onPublished();
              }}
            />
          </LineSourceContext>
        </DrawnFromRecordingForm>
      </SaveSourceContext>
    </div>
  );
}
