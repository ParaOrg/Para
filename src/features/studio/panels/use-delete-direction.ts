import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { DirectionRow } from '@/features/routes/model/routes';

import type { DeleteStanding } from './delete-standing';
import { DELETED, deleteQuestion, heldText, reasonOf } from './delete-words';
import { discardedToast } from './discarded-toast';
import type { SaveToast } from './save-toast';
import type { useConfirm } from './use-confirm';
import { otherEditorHolding } from '../data/draft-guard';
import { deleteDirectionDraft, draftRefusal } from '../data/draft-save';
import { DRAFTED } from '../data/draft-words';
import { draftOf } from '../data/drafts';
import { reviewMessage } from '../data/review-commands';
import { useReviewCommand } from '../data/use-review-query';

interface UseDeleteDirectionOptions {
  saved: Pick<ReturnType<typeof useSavedRoutes<DirectionRow>>, 'select' | 'reload'>;
  confirm: ReturnType<typeof useConfirm>['confirm'];
  setStanding: (standing: DeleteStanding | null) => void;
  setNotice: (toast: SaveToast | null) => void;
}

/**
 * A direction deleted, approved at once (useDeleteActions). If the editor already has a draft of
 * the route, the question says its unapproved changes are discarded, and on Delete the draft is
 * discarded before the delete, so the delete is the only change approved; Cancel changes nothing.
 * If the approval is refused, the removal draft stays stored and the message says why.
 */
export function useDeleteDirection({
  saved,
  confirm,
  setStanding,
  setNotice,
}: UseDeleteDirectionOptions) {
  const runReviewCommand = useReviewCommand();

  const run = async (direction: DirectionRow, isAgreed: boolean): Promise<void> => {
    const subjectId = direction.id;
    setStanding(null);
    // Once the editor's own draft is discarded, a later failure must say so: it is gone.
    let hasDiscarded = false;
    let isGone = false;
    try {
      const ownDraft = await draftOf('route', direction.routeId);
      const holder = await otherEditorHolding(ownDraft);
      if (holder !== null) {
        setStanding({ subjectId, state: 'blocked', text: heldText(holder, 'route', 'deleted') });
        return;
      }
      // Trying again asks nothing twice, unless there is a draft again for it to discard.
      const isYes = (isAgreed && !ownDraft) || (await confirm(deleteQuestion(direction, ownDraft)));
      if (!isYes) return;
      setStanding({ subjectId, state: 'busy', text: 'Deleting this direction…' });
      if (ownDraft) {
        const discarded = await runReviewCommand({ action: 'discard', draft: ownDraft });
        if (discarded.code !== 'discarded') throw new Error(reviewMessage(discarded));
        hasDiscarded = true;
        if (discarded.usesLeft !== undefined) setNotice(discardedToast(discarded));
      }
      const stored = await deleteDirectionDraft(direction);
      const refusal = draftRefusal(stored);
      if (refusal) throw new Error(refusal);
      isGone = true;
      setStanding(null);
      saved.select(null);
      // The delete is the draft's only change: approved in the same press, so it is gone
      // and not parked in a draft, where Discard would undo it.
      const approved =
        stored.draft && (await runReviewCommand({ action: 'publish', draft: stored.draft }));
      if (approved?.code === 'approved') {
        await saved.reload();
        setNotice({ kind: 'success', text: DELETED });
        return;
      }
      setNotice(
        approved
          ? { kind: 'problem', text: reviewMessage(approved) }
          : { kind: 'success', text: DRAFTED },
      );
    } catch (e) {
      const text = `${hasDiscarded ? 'Your draft was discarded, but the delete' : 'The delete'} did not go through: ${reasonOf(e)}.`;
      if (isGone) {
        // Its panel has closed: said over the map.
        setNotice({ kind: 'problem', text });
        return;
      }
      setStanding({
        subjectId,
        state: 'stopped',
        text: `${text} The published route is still on the map.`,
        onRetry: () => void run(direction, true),
      });
    }
  };
  return (direction: DirectionRow) => run(direction, false);
}
