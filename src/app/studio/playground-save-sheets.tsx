import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  SaveCheckContext,
  StudioSaveSheets,
  type RouteStarts,
  type useContributionStart,
  type useDrawing,
  type useSaveFlow,
  type useSaveTarget,
} from '@/features/studio';

interface PlaygroundSaveSheetsProps {
  isPlayground: boolean;
  /** A route's form beside the map while it is drawn (StudioSaveSheets). */
  isBeside: boolean;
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
  isBeside,
  draw,
  saved,
  hotspots,
  target,
  saveFlow,
  contribution,
  starts,
  draftHotspots,
}: PlaygroundSaveSheetsProps) {
  const { isSaving, setIsSaving, onDrafted, onPublished, onUnpublished, onDiscarded } = saveFlow;

  // What was pressed had the focus and goes out of sight with the form: the map has it then, not
  // the page. Once the form is away, as the map is out of reach under it.
  const handleBackToMap = () => {
    setIsSaving(false);
    queueMicrotask(draw.focusMap);
  };

  return (
    <div inert={!isPlayground} className={isPlayground ? 'contents' : 'hidden'}>
      <SaveCheckContext value={contribution.checkSource}>
        <StudioSaveSheets
          isSaving={isSaving}
          isBeside={isBeside}
          draw={draw}
          saved={saved}
          hotspots={hotspots}
          target={target}
          isWhole={starts.isWhole}
          onStartFrom={starts.startInstead}
          draftHotspots={draftHotspots}
          onDrafted={(subjectId, routeId) => {
            void contribution.recordSaved(subjectId, draw.controlPoints);
            if (routeId) void starts.osm.recordSaved(routeId);
            onDrafted();
          }}
          onUnpublished={onUnpublished}
          onDiscarded={onDiscarded}
          onPublished={(subjectId, routeId) => {
            void contribution.recordSaved(subjectId, draw.controlPoints);
            if (routeId) void starts.osm.recordSaved(routeId);
            onPublished();
          }}
          onCancel={handleBackToMap}
        />
      </SaveCheckContext>
    </div>
  );
}
