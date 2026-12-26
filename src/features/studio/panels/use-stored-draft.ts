import { useQuery } from '@tanstack/react-query';

import { discardedToast } from './discarded-toast';
import { DISCARD_OTHERS_QUESTION, DISCARD_QUESTION, KEEP_QUESTION } from './draft-questions';
import type { SaveToast } from './save-toast';
import { useConfirm } from './use-confirm';
import { useStudioSession } from '../auth/use-studio-session';
import { otherDiscardOf } from '../data/draft-discard';
import { RecordingsUnreadError } from '../data/draft-recordings';
import { draftOf } from '../data/drafts';
import { reviewMessage, type ReviewAction } from '../data/review-commands';
import { reviewKeys } from '../data/review-keys';
import type { DraftKind, DraftRow } from '../data/review-schema';
import { useKeepDraftMutation, useReviewMutation } from '../data/use-review-query';

interface UseStoredDraftOptions {
  kind: DraftKind;
  /** The route or hotspot the sidebar shows; null for one never saved. */
  subjectId: string | null;
  /** Whether the form or the line differs from what is stored; it never does on a card. */
  isChanged?: boolean;
  /** The form's own Publish: saves what is on screen as the draft, then publishes it. */
  publishForm?: () => void;
  /** It was approved as stored: the map has changed, and the drawing ends. */
  onApproved?: () => void;
  /** It was discarded: what is published stands as it was, and the drawing ends. Hears what to say of it. */
  onDiscarded?: (said: SaveToast) => void;
}

/** The conflict, said beside Keep my draft: what happened and the two ways on. */
export const KEEPABLE_CONFLICT =
  'Another editor published a change since this draft began. Keep your draft to approve it over theirs, or discard it.';

/** Said once Keep my draft has moved the draft onto the approved revision now. */
export const KEPT = 'Draft kept on the latest published version. Approve it again when ready.';
/**
 * The draft kept for the sidebar's route or hotspot, read under the key its Edit opened it by,
 * and what the footer does with it. Approve, with the draft just what is on screen, publishes the draft
 * at the revision read (publish_draft's check refuses one saved since); changed, or with the draft
 * another editor's, it is the form's Publish, which saves first and is refused on theirs. Discard drops it: the editor's own, or another's once it has gone 7 days without a change (`otherDiscard`). `footer` is SaveFooter's.
 */
export function useStoredDraft({
  kind,
  subjectId,
  isChanged = false,
  publishForm,
  onApproved,
  onDiscarded,
}: UseStoredDraftOptions) {
  const userId = useStudioSession()?.user.id ?? null;
  const query = useQuery({
    queryKey: reviewKeys.draftOf(kind, subjectId ?? ''),
    queryFn: () => draftOf(kind, subjectId ?? ''),
    enabled: subjectId !== null,
  });
  const mutation = useReviewMutation();
  const keeping = useKeepDraftMutation();
  const { confirm, confirmDialog } = useConfirm();
  const draft: DraftRow | null = subjectId === null ? null : (query.data ?? null);
  // Read as of when the draft was: no clock in render, and the database decides anyway.
  const otherDiscard =
    draft !== null && userId !== null
      ? otherDiscardOf(draft, userId, new Date(query.dataUpdatedAt))
      : null;
  // One whose maker is gone is nobody's, and taken as the editor's own.
  const isOwn = draft !== null && userId !== null && otherDiscard === null;
  // What a form publishes as it is stored: never another editor's, which can be made while the
  // form stands open and is read when its tab comes back, but is not what the form shows.
  const isFormsDraft = draft !== null && otherDiscard === null;

  const run = async (action: ReviewAction) => {
    if (!draft || mutation.isPending) return;
    const question = otherDiscard === null ? DISCARD_QUESTION : DISCARD_OTHERS_QUESTION;
    if (action === 'discard' && !(await confirm(question))) return;
    // Awaited, not mutate's own onSuccess: approving or discarding a draft with no approved row
    // re-reads the drafts, and the sidebar showing it is replaced before a per-call onSuccess
    // would run (TanStack Query drops those once the caller unmounts).
    mutation.mutateAsync({ action, draft }).then(
      (result) => {
        if (result.code === 'approved') onApproved?.();
        if (result.code === 'discarded') onDiscarded?.(discardedToast(result));
      },
      // A failure is the mutation's error, which the sidebar shows (DraftAlert).
      () => undefined,
    );
  };

  const result = mutation.data;
  const refusal =
    result && result.code !== 'approved' && result.code !== 'discarded'
      ? reviewMessage(result)
      : null;
  const approve = () => void run('publish');
  const isPublishStored = (isFormsDraft && !isChanged) || !publishForm;
  const discard = () => void run('discard');
  // An approval refused as stale names the approved revision now: the maker may keep the draft
  // on it (refresh_draft_base) and approve again.
  const conflictRevision =
    result?.code === 'conflict' && isOwn ? result.current_revision : undefined;
  const keep = async () => {
    if (!draft || conflictRevision === undefined || keeping.isPending) return;
    if (!(await confirm(KEEP_QUESTION))) return;
    keeping.mutate(
      { kept: draft, revision: conflictRevision },
      { onSuccess: (answer) => answer.code === 'ok' && mutation.reset() },
    );
  };
  const keptAnswer = keeping.data;
  return {
    /** Beside the error (DraftAlert): Keep my draft on a conflict and what it did, or Try again. */
    keeping: {
      onKeep: conflictRevision !== undefined ? () => void keep() : undefined,
      isKeeping: keeping.isPending,
      onRetry: mutation.error instanceof RecordingsUnreadError ? approve : undefined,
      keepNotice: keeping.error
        ? keeping.error.message
        : keptAnswer
          ? keptAnswer.code === 'ok'
            ? KEPT
            : reviewMessage(keptAnswer)
          : null,
      isKept: !keeping.error && keptAnswer?.code === 'ok',
    },
    /** Approve, the stored draft as it is: what a card offers on another editor's draft. */
    approve,
    /** Another editor's draft: Discard once the 7 days are up, or when it will be (LockedDraft). */
    otherDiscard,
    discard,
    isDiscarding: mutation.isPending && mutation.variables.action === 'discard',
    isApproving: mutation.isPending && mutation.variables.action === 'publish',
    /** Why Approve or Discard did nothing, in the editor's words; null when nothing failed. */
    error: mutation.error
      ? mutation.error.message
      : conflictRevision !== undefined
        ? KEEPABLE_CONFLICT
        : refusal,
    /** What Discard and Keep my draft ask first, for whoever shows them to draw. */
    confirmDialog,
    footer: {
      hasDraft: isFormsDraft,
      draftBusy: mutation.isPending ? mutation.variables.action : null,
      onPublish: isPublishStored ? approve : publishForm,
      isPublishStored,
      onDiscard: isOwn && onDiscarded ? discard : undefined,
    },
  };
}
