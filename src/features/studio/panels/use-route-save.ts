import { useContext, useRef, useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { notPublished } from './not-published';
import { isOffline, saveFailure, type SaveFailure } from './save-failure';
import { NOT_PUBLISHED, type SaveIntent } from './save-intent';
import { SaveSourceContext, type DraftUse } from './save-source';
import { useLostPublish } from './use-lost-publish';
import type { useSaveFacts } from './use-save-facts';
import { draftRefusal, saveRouteDraft } from '../data/draft-save';
import type { LastRouteSave } from '../data/route-save-again';
import type { SaveInput } from '../data/route-save-input';
import { useReviewMutation } from '../data/use-review-query';
import type { Drawing } from '../drawing/use-drawing';

/** What the save panel's form contributes to a save; the line and its borrow come from the drawing. */
type RouteSaveForm = Pick<
  SaveInput,
  | 'routeId'
  | 'directionId'
  | 'writeRoute'
  | 'signboard'
  | 'mode'
  | 'fareNote'
  | 'headHotspotId'
  | 'tailHotspotId'
  | 'isLoop'
  | 'via'
>;

interface UseRouteSaveOptions {
  facts: Pick<
    ReturnType<typeof useSaveFacts>,
    'borrowedForSave' | 'borrowParent' | 'borrowPart' | 'reversed'
  >;
  draw: Pick<Drawing, 'controlPoints' | 'segments'>;
  hotspots: HotspotRow[];
  /** Hears the direction the draft holds and its route, for what was made from it. The map is unchanged until approval. */
  onDrafted?: (directionId: string, routeId: string) => void;
  /** Hears the direction a publish made published and its route: the map has changed. */
  onPublished?: (directionId: string, routeId: string) => void;
}

/**
 * The save panel's save, stored as a draft and, for Publish, approved in the same press: busy
 * with what was asked while it runs, its error in the editor's words.
 */
export function useRouteSave({
  facts,
  draw,
  hotspots,
  onDrafted,
  onPublished,
}: UseRouteSaveOptions) {
  // The save under way, by what was asked of it: the footer names it on its button.
  const [busy, setBusy] = useState<SaveIntent | null>(null);
  const [error, setError] = useState<SaveFailure | null>(null);
  // The line is in the draft, though the form is still open: its publish was refused.
  const [isStored, setIsStored] = useState(false);
  // A new route's id for its draft, the same on every retry: a claim whose
  // answer was lost then updates that draft instead of making a second one.
  const newRouteId = useRef<string | null>(null);
  const saved = useRef<readonly LastRouteSave[]>([]);
  const remembered = useRef<readonly DraftUse[]>([]);
  const lostPublish = useLostPublish('route');
  const review = useReviewMutation();
  const source = useContext(SaveSourceContext);

  async function save(form: RouteSaveForm, intent: SaveIntent) {
    const wasOffline = isOffline();
    setBusy(intent);
    setError(null);
    try {
      await source?.check();
      // The borrow on the parent's full line, read now if it has not come.
      const borrowed = await facts.borrowedForSave();
      const input: SaveInput = {
        ...form,
        reversed: facts.reversed,
        controlPoints: draw.controlPoints,
        segments: draw.segments,
        // A parent deleted since, or a borrowed part redrawn away, borrows nothing.
        borrowedFrom: facts.borrowParent && borrowed > 0 ? facts.borrowParent.id : null,
        borrowedPart: facts.borrowPart,
        borrowedMetres: borrowed > 0 ? Math.round(borrowed) : null,
      };
      newRouteId.current ??= crypto.randomUUID();
      if (!form.routeId) await lostPublish.check(newRouteId.current);
      const { result, routeId, directionId } = await saveRouteDraft(
        input,
        hotspots,
        newRouteId.current,
        saved,
        (ids) => source?.remember({ subjectId: ids.directionId, draftOf: ids.routeId, remembered }),
      );
      const refusal = draftRefusal(result);
      if (refusal) throw new Error(refusal);
      setIsStored(true);
      const { draft } = result;
      await source?.record({ subjectId: directionId, draftOf: routeId, remembered, intent, draft });
      // Publish is the draft save and then publish_draft at the revision it saved, in one press.
      if (intent === 'publish') {
        // Without the draft's row there is nothing to publish: never call that published.
        if (!draft) throw new Error(NOT_PUBLISHED);
        const published = await review
          .mutateAsync({ action: 'publish', draft })
          .catch((err: unknown) => {
            throw lostPublish.failed(err);
          });
        if (published.code !== 'approved') throw new Error(notPublished(published));
        if (onPublished) onPublished(directionId, routeId);
        else setBusy(null);
        return;
      }
      if (onDrafted) onDrafted(directionId, routeId);
      else setBusy(null);
    } catch (err) {
      setError(saveFailure(err, wasOffline));
      // Only on failure: a save that succeeds closes the panel.
      setBusy(null);
    }
  }

  return { busy, error, isStored, save };
}
