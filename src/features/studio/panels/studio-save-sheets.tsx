import { useQueryClient } from '@tanstack/react-query';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import type { BoxStep } from './box-step';
import { HotspotFormFrame } from './hotspot-form-frame';
import { HotspotPanel } from './hotspot-panel';
import { KeptSaveSheet } from './kept-save-sheet';
import { SaveBesideFrame } from './save-frames';
import { SavePanel } from './save-panel';
import type { SaveToast } from './save-toast';
import type { OtherStart } from './start-choices';
import type { SaveTarget } from './use-save-target';
import { useStudioSession } from '../auth/use-studio-session';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import { isAnothersDraft } from '../data/draft-lock';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';
import { useHotspotToEditQuery } from '../data/use-hotspot-to-edit-query';
import { useRouteToEditQuery } from '../data/use-route-to-edit-query';
import { whyCannotSave } from '../drawing/toolbar-text';
import type { Drawing } from '../drawing/use-drawing';

type Saved = ReturnType<typeof useSavedRoutes<DirectionRow>>;
type Hotspots = ReturnType<typeof useSavedHotspots<HotspotRow>>;

interface StudioSaveSheetsProps {
  /** Whether Done has opened the save form. */
  isSaving: boolean;
  /**
   * The form is up the whole time its line or box is drawn (signed in: a box's on every screen, a
   * route's on a computer), rather than covering the map at Done.
   */
  isBeside?: boolean;
  draw: Drawing;
  saved: Pick<Saved, 'directions'>;
  hotspots: Pick<Hotspots, 'hotspots' | 'linkedDirectionIds' | 'reload'>;
  target: Pick<SaveTarget, 'editing' | 'parentRoute' | 'slotReversed'>;
  /** The line was laid out whole (useRouteStarts): its last point is where it ends. */
  isWhole?: boolean;
  /** Starts the route from another line instead (SavePanel). */
  onStartFrom?: (start: OtherStart) => void;
  /** Hotspots that are drafts only (useDraftOnly): an outline drawn for one opens on its draft. */
  draftHotspots?: readonly HotspotRow[];
  /** Hears that a save was stored as a draft; a route's save names its route. */
  onDrafted?: (routeId?: string) => void;
  /** A draft published, a route's or a hotspot's: the map has changed. A route's names its route. */
  onPublished?: (routeId?: string) => void;
  /** A published route or hotspot unpublished: the map has changed. */
  onUnpublished?: () => void;
  /** The editor's own draft was dropped (Discard draft): the drawing ends. */
  onDiscarded?: (said: SaveToast) => void;
  /** On to a hotspot's details, as the strip's Done goes. */
  onNext: () => void;
  onCancel: () => void;
}

/**
 * The drawing's form: a hotspot's for an area trace, up the whole time it is drawn
 * (HotspotFormFrame); a route's for a line, beside the map on a computer and over it once Done is
 * pressed elsewhere.
 */
export function StudioSaveSheets({
  isSaving,
  isBeside = false,
  draw,
  saved,
  hotspots,
  target,
  isWhole,
  onStartFrom,
  onDrafted,
  onPublished,
  onUnpublished,
  onDiscarded,
  onNext,
  onCancel,
  draftHotspots = [],
}: StudioSaveSheetsProps) {
  const isPhone = useIsPhoneScreen();
  const step: BoxStep = isSaving ? 'details' : 'drawing';
  // The hotspot being edited, when the area trace came from a saved one, or from a draft only.
  const approvedHotspot = draw.area?.hotspotId
    ? ([...hotspots.hotspots, ...draftHotspots].find((s) => s.id === draw.area?.hotspotId) ?? null)
    : null;
  // As the editor's own draft has it, when there is one: what the save builds on. The card's
  // Edit read it fresh into the cache just before, so it is here from the first render.
  const toEdit = useHotspotToEditQuery(approvedHotspot);
  const editingHotspot = toEdit.data?.hotspot ?? approvedHotspot;

  // The route's facts as the editor's own draft has them, when there is one: a save builds on
  // the draft, so the form must start from it (route-to-edit.ts).
  const approvedRoute = target.editing?.route ?? target.parentRoute;
  const routeToEdit = useRouteToEditQuery(approvedRoute);
  const draftedRoute = routeToEdit.data ?? approvedRoute;
  // By what has ever been read: a later read that fails leaves the form and what was typed alone.
  const isRouteRead = routeToEdit.data !== undefined;
  const isHotspotRead = toEdit.data !== undefined;
  // A direction of a published route with no draft of the editor's own, read in the same cached
  // read routeToEdit made: what the sidebar opened on is published. Another editor's draft
  // leaves it published: the sidebar is theirs to change, not this editor's.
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
  const handleDrafted = (_subjectId: string, routeId?: string) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onDrafted?.(routeId);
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
    hotspots: hotspots.hotspots,
    directions: saved.directions,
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
    directions: saved.directions,
    hotspots: hotspots.hotspots,
    onDrafted: handleDrafted,
    onPublished: handlePublished,
    onUnpublished,
    onDiscarded: handleDiscarded,
    onConflict: hotspots.reload,
  };

  return (
    <>
      {isBeside && draw.drawing && draw.area && (
        <HotspotFormFrame step={step} isPhone={isPhone} isPlacing={draw.entryPoints.isPlacing}>
          <HotspotPanel
            // A new outline is a new form; the form takes its fields once, so it starts again
            // when the read lands after it opened.
            key={`${draw.area.hotspotId ?? 'new'}:${isHotspotRead ? 'read' : 'reading'}`}
            {...hotspotForm}
            step={step}
            isPhone={isPhone}
            isPublished={!!approvedHotspot && isHotspotRead && !hasOwnHotspotDraft}
            onNext={onNext}
            onBack={onCancel}
          />
        </HotspotFormFrame>
      )}

      {isBeside && draw.drawing && !draw.area && (
        <SaveBesideFrame>
          <SavePanel
            // A new line is a new form: what was typed for the last one doesn't carry over. The
            // form takes the route's facts once, so it starts again when the draft is read (Edit
            // route reads it fresh into the cache, and a draft save drops the cached ones).
            key={`${draw.target.routeId}:${draw.target.directionId}:${isRouteRead ? 'read' : 'reading'}`}
            {...routeForm}
            isPublished={isPublished}
            saveBlocked={draftNotRead ?? whyCannotSave(draw)}
          />
        </SaveBesideFrame>
      )}

      {!isBeside && draw.drawing && !draw.area && (
        <KeptSaveSheet isOpen={isSaving}>
          <SavePanel
            key={isRouteRead ? 'read' : 'reading'}
            {...routeForm}
            saveBlocked={draftNotRead}
            onCancel={onCancel}
          />
        </KeptSaveSheet>
      )}
    </>
  );
}
