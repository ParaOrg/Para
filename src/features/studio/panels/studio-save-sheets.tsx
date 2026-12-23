import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { HotspotPanel } from './hotspot-panel';
import { SaveBesideFrame, SaveSheetFrame } from './save-frames';
import { SavePanel } from './save-panel';
import type { SaveTarget } from './use-save-target';
import { useStudioSession } from '../auth/use-studio-session';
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
   * The sidebar stands beside the map the whole time its line or outline is
   * drawn, rather than covering the map at Done (a computer's screen, signed in).
   */
  isBeside?: boolean;
  draw: Drawing;
  saved: Pick<Saved, 'directions'>;
  hotspots: Pick<Hotspots, 'hotspots' | 'linkedDirectionIds' | 'reload'>;
  target: Pick<SaveTarget, 'editing' | 'parentRoute' | 'slotReversed'>;
  /** Hotspots that are drafts only (useDraftOnly): an outline drawn for one opens on its draft. */
  draftHotspots?: readonly HotspotRow[];
  /** Hears what a save stored as a draft; a route's save names its route too. */
  onDrafted?: (subjectId: string, routeId?: string) => void;
  /** A draft published, a route's or a hotspot's: the map has changed. A route's names its route too. */
  onPublished?: (subjectId: string, routeId?: string) => void;
  /** A published route or hotspot unpublished: the map has changed. */
  onUnpublished?: () => void;
  /** The editor's own draft was dropped (Discard draft): the drawing ends. */
  onDiscarded?: () => void;
  onCancel: () => void;
}

/**
 * The sidebar: a hotspot's for an area trace, a route's for a line; beside the
 * map the whole time it is drawn on a computer, over the map once Done is
 * pressed on a phone.
 */
export function StudioSaveSheets({
  isSaving,
  isBeside = false,
  draw,
  saved,
  hotspots,
  target,
  onDrafted,
  onPublished,
  onUnpublished,
  onDiscarded,
  onCancel,
  draftHotspots = [],
}: StudioSaveSheetsProps) {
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
  // A direction of a published route with no draft of the editor's own, read in the same cached
  // read routeToEdit made: what the sidebar opened on is published. Another editor's draft
  // leaves it published: the sidebar is theirs to change, not this editor's.
  const client = useQueryClient();
  const userId = useStudioSession()?.user.id ?? null;
  const routeDraft = approvedRoute
    ? client.getQueryData<DraftRow | null>(reviewKeys.draftOf('route', approvedRoute.id))
    : undefined;
  const hasOwnDraft = !!routeDraft && (userId === null || !isAnothersDraft(routeDraft, userId));
  // The line as it first came in for this route and direction (or the outline, for this
  // hotspot), kept here rather than in the form, which starts again when the draft's read lands:
  // a line moved before that is a change all the same.
  const lineKey = draw.area
    ? `hotspot:${draw.area.hotspotId ?? 'new'}`
    : `${draw.target.routeId}:${draw.target.directionId}`;
  const lineNow = JSON.stringify(draw.controlPoints);
  const [openedLine, setOpenedLine] = useState<{ key: string; line: string } | null>(null);
  if (draw.drawing && draw.controlPoints.length > 0 && openedLine?.key !== lineKey)
    setOpenedLine({ key: lineKey, line: lineNow });
  const isLineAsOpened = openedLine?.key === lineKey && openedLine.line === lineNow;
  const isPublished = !!target.editing && routeToEdit.isSuccess && !hasOwnDraft && isLineAsOpened;
  // Until the draft is read, Save would build on facts the form does not show: it waits.
  const draftNotRead =
    approvedRoute && routeToEdit.isPending
      ? 'Reading your draft of this route…'
      : routeToEdit.isError
        ? 'Couldn’t read your draft of this route. Close this and open it again.'
        : null;
  // A draft saved here makes every cached draft stale: the next Edit or card reads afresh.
  const handleDrafted = (subjectId: string, routeId?: string) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onDrafted?.(subjectId, routeId);
  };
  // A publish makes every cached draft stale too: the draft it published is gone.
  const handlePublished = (subjectId: string, routeId?: string) => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onPublished?.(subjectId, routeId);
  };
  // A discard leaves no draft to read: the next Edit or card reads afresh.
  const handleDiscarded = () => {
    client.removeQueries({ queryKey: reviewKeys.draftsOf() });
    onDiscarded?.();
  };
  const routeForm = {
    draw,
    existing: target.editing && draftedRoute ? { ...target.editing, route: draftedRoute } : null,
    route: target.parentRoute ? draftedRoute : null,
    slotReversed: target.slotReversed,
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
  };

  return (
    <>
      {isBeside && draw.drawing && draw.area && (
        <SaveBesideFrame>
          <HotspotPanel
            // A new outline is a new form; the form takes its fields once, so it starts again
            // when the read lands after it opened.
            key={`${draw.area.hotspotId ?? 'new'}:${toEdit.isSuccess ? 'read' : 'reading'}`}
            {...hotspotForm}
            isPublished={
              !!approvedHotspot && toEdit.isSuccess && !hasOwnHotspotDraft && isLineAsOpened
            }
            saveBlocked={whyCannotSave(draw)}
          />
        </SaveBesideFrame>
      )}

      {!isBeside && isSaving && draw.drawing && draw.area && (
        <SaveSheetFrame isAside={draw.entryPoints.isPlacing}>
          <HotspotPanel
            // The form takes its fields once: started again if the read lands after it opened.
            key={toEdit.isSuccess ? 'read' : 'reading'}
            {...hotspotForm}
            onCancel={onCancel}
          />
        </SaveSheetFrame>
      )}

      {isBeside && draw.drawing && !draw.area && (
        <SaveBesideFrame>
          <SavePanel
            // A new line is a new form: what was typed for the last one doesn't carry over. The
            // form takes the route's facts once, so it starts again when the draft is read (Edit
            // route reads it fresh into the cache, and a draft save drops the cached ones).
            key={`${draw.target.routeId}:${draw.target.directionId}:${routeToEdit.isSuccess ? 'read' : 'reading'}`}
            {...routeForm}
            isPublished={isPublished}
            saveBlocked={draftNotRead ?? whyCannotSave(draw)}
          />
        </SaveBesideFrame>
      )}

      {!isBeside && isSaving && draw.drawing && !draw.area && (
        <SaveSheetFrame>
          <SavePanel
            key={routeToEdit.isSuccess ? 'read' : 'reading'}
            {...routeForm}
            saveBlocked={draftNotRead}
            onCancel={onCancel}
          />
        </SaveSheetFrame>
      )}
    </>
  );
}
