import { useQueryClient } from '@tanstack/react-query';
import type { MapLibreMap } from 'maplibre-gl';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { HotspotFormFrame } from './hotspot-form-frame';
import { HotspotPanel } from './hotspot-panel';
import { RouteFormFrame } from './route-form-frame';
import { SavePanel } from './save-panel';
import type { SaveToast } from './save-toast';
import type { OtherStart } from './start-choices';
import type { DrawPanels } from './use-draw-panels';
import type { SaveTarget } from './use-save-target';
import { useStudioSession } from '../auth/use-studio-session';
import { isAnothersDraft } from '../data/draft-lock';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';
import { useHotspotToEditQuery } from '../data/use-hotspot-to-edit-query';
import { useRouteToEditQuery } from '../data/use-route-to-edit-query';
import { whyCannotSave } from '../drawing/toolbar-text';
import type { Drawing } from '../drawing/use-drawing';

type Hotspots = ReturnType<typeof useSavedHotspots<HotspotRow>>;

interface StudioSaveSheetsProps {
  map: MapLibreMap | null;
  /** Where the drawing's form stands, and the way to a route's details and back. */
  panels: DrawPanels;
  draw: Drawing;
  hotspots: Pick<Hotspots, 'hotspots' | 'linkedDirectionIds' | 'reload'>;
  target: Pick<
    SaveTarget,
    'editing' | 'parentRoute' | 'slotReversed' | 'directions' | 'hotspots' | 'notRead'
  >;
  /** The line was laid out whole (useRouteStarts): its last point is where it ends. */
  isWhole?: boolean;
  /** Starts the route from another line instead (SavePanel). */
  onStartFrom?: (start: OtherStart) => void;
  /** Hotspots that are drafts only (useDraftOnly): an outline drawn for one opens on its draft. */
  draftHotspots?: readonly HotspotRow[];
  /** Hears that a save was stored as a draft; a route's names its route and the direction saved. */
  onDrafted?: (routeId?: string, directionId?: string) => void;
  /** A draft published, a route's or a hotspot's: the map has changed. A route's names its route. */
  onPublished?: (routeId?: string) => void;
  /** A published route or hotspot unpublished: the map has changed. */
  onUnpublished?: () => void;
  /** The editor's own draft was dropped: the drawing ends. */
  onDiscarded?: (said: SaveToast) => void;
}

/**
 * The drawing's form, up the whole time a route's line (RouteFormFrame) or a hotspot's box
 * (HotspotFormFrame) is drawn, in its two steps.
 */
export function StudioSaveSheets({
  map,
  panels,
  draw,
  hotspots,
  target,
  isWhole,
  onStartFrom,
  onDrafted,
  onPublished,
  onUnpublished,
  onDiscarded,
  draftHotspots = [],
}: StudioSaveSheetsProps) {
  const { step, isPhone, hasRoutePanel, hasHotspotPanel, onDone, onBack } = panels;
  // The hotspot being edited, when the area trace came from a saved one, or from a draft only.
  const approvedHotspot = draw.area?.hotspotId
    ? ([...hotspots.hotspots, ...draftHotspots].find((s) => s.id === draw.area?.hotspotId) ?? null)
    : null;
  // As the editor's own draft has it, if any. The card's Edit read it fresh into the cache just before.
  const toEdit = useHotspotToEditQuery(approvedHotspot);
  const editingHotspot = toEdit.data?.hotspot ?? approvedHotspot;

  // As the editor's own draft has it, if any: a save builds on it, so the form starts from it.
  const approvedRoute = target.editing?.route ?? target.parentRoute;
  const routeToEdit = useRouteToEditQuery(approvedRoute);
  const draftedRoute = routeToEdit.data ?? approvedRoute;
  // By what has ever been read: a later read that fails leaves the form and what was typed alone.
  const [isRouteRead, isHotspotRead] = [routeToEdit, toEdit].map((read) => read.data !== undefined);
  // A published route's direction with no draft of the editor's own, by the cached read routeToEdit
  // made. Another editor's draft leaves it published: the form is theirs to change.
  const client = useQueryClient();
  const userId = useStudioSession()?.user.id ?? null;
  const routeDraft = approvedRoute
    ? client.getQueryData<DraftRow | null>(reviewKeys.draftOf('route', approvedRoute.id))
    : undefined;
  const hasOwnDraft = !!routeDraft && (userId === null || !isAnothersDraft(routeDraft, userId));
  const isPublished = !!target.editing && isRouteRead && !hasOwnDraft;
  // Until the draft is read, Save would build on facts the form does not show: it waits.
  const draftNotRead =
    approvedRoute && routeToEdit.isPending
      ? 'Reading your draft of this route…'
      : routeToEdit.isError && !isRouteRead
        ? 'Couldn’t read your draft of this route. Close this and open it again.'
        : null;
  // A draft saved here makes every cached draft stale: the next Edit or card reads afresh.
  const handleDrafted = (subjectId: string, routeId?: string) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    // Read again before the page hears of the save: a card it opens waits for this read.
    void client.invalidateQueries({ queryKey: reviewKeys.drafts() });
    onDrafted?.(routeId, routeId && subjectId);
  };
  // A publish makes every cached draft stale too, as a discard does: the draft is gone.
  const handlePublished = (_subjectId: string, routeId?: string) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onPublished?.(routeId);
  };
  const handleDiscarded = (said: SaveToast) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onDiscarded?.(said);
  };
  const routeForm = {
    draw,
    existing: target.editing && draftedRoute ? { ...target.editing, route: draftedRoute } : null,
    route: target.parentRoute ? draftedRoute : null,
    slotReversed: target.slotReversed,
    isWhole,
    onStartFrom,
    hotspots: target.hotspots,
    directions: target.directions,
    onDrafted: handleDrafted,
    onPublished: handlePublished,
    onUnpublished,
    onDiscarded: handleDiscarded,
    onPlaceSaved: () => void hotspots.reload(),
  };

  // A published hotspot with no draft of the editor's own, as for a route (above).
  const hotspotDraft = approvedHotspot
    ? client.getQueryData<DraftRow | null>(reviewKeys.draftOf('hotspot', approvedHotspot.id))
    : undefined;
  const hasOwnHotspotDraft =
    !!hotspotDraft && (userId === null || !isAnothersDraft(hotspotDraft, userId));
  const hotspotForm = {
    draw,
    existing: editingHotspot,
    existingLinks:
      toEdit.data?.linkedDirectionIds ??
      (editingHotspot ? hotspots.linkedDirectionIds(editingHotspot.id) : []),
    directions: target.directions,
    hotspots: hotspots.hotspots,
    onDrafted: handleDrafted,
    onPublished: handlePublished,
    onUnpublished,
    onDiscarded: handleDiscarded,
    onConflict: hotspots.reload,
  };

  return (
    <>
      {hasHotspotPanel && draw.area && (
        <HotspotFormFrame step={step} isPhone={isPhone} isPlacing={draw.entryPoints.isPlacing}>
          <HotspotPanel
            // A new outline is a new form; the form takes its fields once, so it starts again
            // when the read lands after it opened.
            key={`${draw.area.hotspotId ?? 'new'}:${isHotspotRead ? 'read' : 'reading'}`}
            {...hotspotForm}
            step={step}
            isPhone={isPhone}
            isPublished={!!approvedHotspot && isHotspotRead && !hasOwnHotspotDraft}
            onNext={onDone}
            onBack={onBack}
          />
        </HotspotFormFrame>
      )}

      {hasRoutePanel && (
        <RouteFormFrame step={step} isPhone={isPhone}>
          <SavePanel
            // A new line is a new form. It takes the route's facts once, so it starts again when the
            // draft is read (Edit route reads it fresh, and a draft save drops the cached ones).
            key={`${draw.target.routeId}:${draw.target.directionId}:${isRouteRead ? 'read' : 'reading'}`}
            {...routeForm}
            step={step}
            isPhone={isPhone}
            isPublished={isPublished}
            map={map}
            linkedTo={hotspots.linkedDirectionIds}
            saveBlocked={target.notRead ?? draftNotRead ?? whyCannotSave(draw)}
            onNext={onDone}
            onBack={onBack}
          />
        </RouteFormFrame>
      )}
    </>
  );
}
