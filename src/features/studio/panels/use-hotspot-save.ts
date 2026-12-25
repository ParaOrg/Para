import { useContext, useRef, useState } from 'react';

import { hotspotRefusal, type HotspotCheck } from './hotspot-checks';
import {
  notPublished,
  PUBLISHED_ALREADY,
  publishFailed,
  PublishUnansweredError,
} from './not-published';
import { NOT_PUBLISHED, type SaveIntent } from './save-intent';
import { SaveSourceContext, type DraftUse } from './save-source';
import { draftRefusal, saveHotspotDraft } from '../data/draft-save';
import { isHotspotSaved } from '../data/hotspot-draft-base';
import type { SaveHotspotInput } from '../data/hotspot-save-input';
import { useReviewMutation } from '../data/use-review-query';

interface UseHotspotSaveOptions {
  /** Hears the hotspot the draft holds, for what was made from it. The map is unchanged until approval. */
  onDrafted?: (hotspotId: string) => void;
  /** Hears the hotspot a publish made published: the map has changed. */
  onPublished?: (hotspotId: string) => void;
  /** The hotspot was published anew since the form opened: reads the map's own list again. */
  onConflict?: () => Promise<void>;
}

/**
 * The hotspot panel's save: the refusals first (hotspotRefusal), then the draft and, for Publish,
 * its approval in the same press; busy with what was asked while it runs, its error in the
 * panel's words.
 */
export function useHotspotSave({ onDrafted, onPublished, onConflict }: UseHotspotSaveOptions) {
  const [busy, setBusy] = useState<SaveIntent | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A new hotspot's id for its draft, the same on every retry (useRouteSave's newRouteId).
  const newHotspotId = useRef<string | null>(null);
  // Its last publish had no answer, so it may be on the map: a second draft of a new one could
  // then never be approved.
  const mayBePublished = useRef(false);
  const remembered = useRef<readonly DraftUse[]>([]);
  const review = useReviewMutation();
  const source = useContext(SaveSourceContext);

  /**
   * Saves the form, `check` the refusal's view of it, `input` what is written, as `intent` asks.
   * `onStored` hears that the draft has the input, or may have: never after a refusal.
   */
  async function save(
    check: HotspotCheck,
    input: Omit<SaveHotspotInput, 'hotspotId' | 'hotspots'>,
    intent: SaveIntent,
    onStored: () => void,
  ) {
    setError(null);
    const refusal = hotspotRefusal(check);
    if (refusal) {
      setError(refusal);
      return;
    }
    setBusy(intent);
    try {
      await source?.check();
      newHotspotId.current ??= crypto.randomUUID();
      if (!check.hotspotId && mayBePublished.current) {
        if (await isHotspotSaved(newHotspotId.current)) throw new Error(PUBLISHED_ALREADY);
        mayBePublished.current = false;
      }
      const id = check.hotspotId ?? newHotspotId.current;
      const sourced = { subjectId: id, draftOf: id, remembered };
      source?.remember(sourced);
      const { result, hotspotId } = await saveHotspotDraft(
        { hotspotId: check.hotspotId, hotspots: check.hotspots, ...input },
        newHotspotId.current,
      ).catch((err: unknown) => {
        // The answer may be all that was lost, and the draft stored.
        onStored();
        throw err;
      });
      // Read again before the refusal lets go of the form: opened again, it shows what is published.
      if (result.code === 'conflict') await onConflict?.();
      const refusal = draftRefusal(result);
      if (refusal) throw new Error(refusal);
      onStored();
      const { draft } = result;
      await source?.record({ ...sourced, intent, draft });
      // Publish is the draft save and then publish_draft at the revision it saved, in one press.
      if (intent === 'publish') {
        if (!draft) throw new Error(NOT_PUBLISHED);
        const published = await review
          .mutateAsync({ action: 'publish', draft })
          .catch((err: unknown) => {
            const failed = publishFailed(err);
            mayBePublished.current = failed instanceof PublishUnansweredError;
            throw failed;
          });
        if (published.code !== 'approved') throw new Error(notPublished(published));
        if (onPublished) onPublished(hotspotId);
        else setBusy(null);
        return;
      }
      if (onDrafted) onDrafted(hotspotId);
      else setBusy(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(null);
    }
  }

  return { busy, error, setError, save };
}
