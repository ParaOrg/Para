import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop, LOOP_WORD, type DirectionRow } from '@/features/routes/model/routes';

import { discardedToast } from './discarded-toast';
import { endsRefusal } from './hotspot-in-use';
import type { SaveToast } from './save-toasts';
import { useConfirm } from './use-confirm';
import { assertNotAnothersDraft } from '../data/draft-guard';
import { deleteDirectionDraft, draftRefusal, DRAFTED } from '../data/draft-save';
import { draftOf, takeDown } from '../data/drafts';
import { reviewMessage } from '../data/review-commands';
import { useReviewCommand } from '../data/use-review-query';

interface DeleteActionsOptions {
  signedIn: boolean;
  /** Signed out, a delete asks for sign-in instead. */
  onSignInNeeded: () => void;
  saved: Pick<ReturnType<typeof useSavedRoutes<DirectionRow>>, 'directions' | 'select' | 'reload'>;
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'select' | 'reload'>;
  setNotice: (toast: SaveToast | null) => void;
}

/**
 * Delete on a trip's card and on a hotspot's: who may, what is refused and
 * what is said. Each confirms first, then writes, closes the card and reloads;
 * a failure is a notice. A hotspot comes off the map by take-down, which Put
 * back undoes. A trip's delete is approved at once. If the editor already has
 * a draft of the route, the confirm says its unapproved changes are discarded,
 * and on Delete the draft is discarded before the delete, so the delete is the
 * only change approved; Cancel changes nothing. Another editor's draft refuses
 * the delete. If the approval is refused, the removal draft stays stored and
 * the notice says why.
 */
export function useDeleteActions({
  signedIn,
  onSignInNeeded,
  saved,
  hotspots,
  setNotice,
}: DeleteActionsOptions) {
  const runReviewCommand = useReviewCommand();
  const { confirm, confirmDialog } = useConfirm();
  const onDeleteHotspot = async (s: HotspotRow) => {
    // As Done does: signed out, the take-down would go out on the publishable
    // key and be refused. Asking for sign-in first lets it go through.
    if (!signedIn) {
      onSignInNeeded();
      return;
    }
    // A route's end cannot go while the route names it (endsRefusal).
    const refusal = endsRefusal(s, saved.directions);
    if (refusal) {
      setNotice({ kind: 'problem', text: refusal });
      return;
    }
    const isYes = await confirm({
      title: `Take down ${s.kind} "${hotspotLabel(s)}"?`,
      confirmLabel: 'Take down',
      isDestructive: true,
    });
    if (!isYes) return;
    try {
      await assertNotAnothersDraft(await draftOf('hotspot', s.id));
      const refusal = draftRefusal(await takeDown('hotspot', s.id));
      if (refusal) throw new Error(refusal);
      hotspots.select(null);
      await hotspots.reload();
    } catch (e) {
      setNotice({ kind: 'problem', text: e instanceof Error ? e.message : String(e) });
    }
  };

  const onDelete = async (v: DirectionRow) => {
    // Signed out, the draft would be refused; ask for sign-in first (onDeleteHotspot).
    if (!signedIn) {
      onSignInNeeded();
      return;
    }
    // Once the editor's own draft is discarded, a later failure must say so: it is gone.
    let hasDiscarded = false;
    try {
      const ownDraft = await draftOf('route', v.routeId);
      await assertNotAnothersDraft(ownDraft);
      const target = isLoop(v)
        ? `the ${LOOP_WORD.toLowerCase()} "${v.route?.name}"`
        : `"${v.route?.name}" — ${v.name}`;
      // A draft whose maker is gone is nobody's, so it is not called "your" changes.
      const discardNote = ownDraft
        ? `${ownDraft.editor_id === null ? 'Unapproved' : 'Your unapproved'} changes to this route will be discarded.`
        : undefined;
      const isYes = await confirm({
        title: `Delete ${target}?`,
        detail: discardNote,
        confirmLabel: 'Delete',
        isDestructive: true,
      });
      if (!isYes) return;
      if (ownDraft) {
        const discarded = await runReviewCommand({ action: 'discard', draft: ownDraft });
        if (discarded.code !== 'discarded') throw new Error(reviewMessage(discarded));
        hasDiscarded = true;
        if (discarded.usesLeft !== undefined) setNotice(discardedToast(discarded));
      }
      const stored = await deleteDirectionDraft(v);
      const refusal = draftRefusal(stored);
      if (refusal) throw new Error(refusal);
      saved.select(null);
      // The delete is the draft's only change: approved in the same press, so it is gone
      // and not parked in a draft, where Discard would undo it.
      const approved =
        stored.draft && (await runReviewCommand({ action: 'publish', draft: stored.draft }));
      if (approved?.code === 'approved') {
        await saved.reload();
        return;
      }
      setNotice(
        approved
          ? { kind: 'problem', text: reviewMessage(approved) }
          : { kind: 'success', text: DRAFTED },
      );
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      setNotice({
        kind: 'problem',
        text: hasDiscarded
          ? `Your draft was discarded, but the delete did not go through: ${reason}`
          : reason,
      });
    }
  };

  return { onDelete, onDeleteHotspot, confirmDialog };
}
