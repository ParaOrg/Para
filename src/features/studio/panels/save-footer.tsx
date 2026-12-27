import { Button } from '@/design-system/primitives/button';

import type { LineStatus } from './line-detail';
import { fixWords, type SaveRefusal } from './save-checks';
import type { SaveIntent } from './save-intent';
import { BusyButton } from '../common/busy-button';
import { PanelNote } from '../common/panel-note';
import type { ReviewAction } from '../data/review-commands';

interface SaveFooterProps {
  /** The save under way, if any: its button says so. */
  busyIntent: SaveIntent | null;
  /** Published and unchanged, there is nothing to save: Unpublish stands in the saves' place. */
  status?: LineStatus;
  isUnpublishing?: boolean;
  onUnpublish?: () => void;
  /** Why a save can't go yet: the line is too short, or the draft it builds on is not read. */
  saveBlocked?: string | null;
  /** Why what is filled in can't be saved, said here as long as it is so. */
  refusal?: SaveRefusal | null;
  /** The way to put the refusal right, where the line and not a field has it. */
  onFixLine?: () => void;
  onPublish: () => void;
  /** Publish sends the draft as it is stored, not the form: a refusal of the form is not its. */
  isPublishStored?: boolean;
  /** A draft is stored for it: Publish reads Approve, which publishes that draft. */
  hasDraft?: boolean;
  /** The editor's own stored draft: Discard, which drops it. */
  onDiscard?: () => void;
  /** What is under way on the stored draft (useStoredDraft): its button says so. */
  draftBusy?: ReviewAction | null;
}

/**
 * What a route's details can be done with (the studio's Figma, E3 and E4), side by side and always
 * in sight: Save as draft, the form's submit, and Publish, or Approve once a draft is stored, which
 * its maker can Discard. What stands in the way of a save is said over them, before one is pressed.
 */
export function SaveFooter({
  busyIntent,
  status = 'draft',
  isUnpublishing = false,
  onUnpublish,
  saveBlocked = null,
  refusal = null,
  onFixLine,
  onPublish,
  isPublishStored = false,
  hasDraft = false,
  onDiscard,
  draftBusy = null,
}: SaveFooterProps) {
  const isBusy = busyIntent !== null || isUnpublishing || draftBusy !== null;
  const isPublishing = busyIntent === 'publish' || draftBusy === 'publish';
  const reason = saveBlocked ?? (refusal && fixWords(refusal));
  const isOff = isBusy || reason !== null;
  const title = reason ?? undefined;
  const isUnpublishOffered = status === 'published' && !!onUnpublish && !hasDraft;
  return (
    <div className="flex shrink-0 flex-col gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 lg:px-5 lg:pb-5">
      {reason && (
        <PanelNote
          tone={saveBlocked ? 'info' : 'problem'}
          role="status"
          testId="save-reason"
          action={
            !saveBlocked && onFixLine
              ? { label: 'Go back and close it', onPress: onFixLine }
              : undefined
          }
        >
          {reason}
        </PanelNote>
      )}
      <div className="flex flex-wrap gap-2 *:flex-1 *:whitespace-nowrap">
        {isUnpublishOffered ? (
          <BusyButton
            isBusy={isUnpublishing}
            variant="secondary"
            label={isUnpublishing ? 'Unpublishing…' : 'Unpublish'}
            onClick={onUnpublish}
            disabled={isBusy}
          />
        ) : (
          <>
            {onDiscard && (
              <Button
                variant="plain"
                tone="error"
                label={draftBusy === 'discard' ? 'Discarding…' : 'Discard'}
                onClick={onDiscard}
                disabled={isBusy}
              />
            )}
            <BusyButton
              isBusy={busyIntent === 'draft'}
              variant="secondary"
              type="submit"
              label={busyIntent === 'draft' ? 'Saving…' : 'Save as draft'}
              disabled={isOff}
              title={title}
            />
            <BusyButton
              isBusy={isPublishing}
              variant="primary"
              type="button"
              label={publishLabel(hasDraft, isPublishing)}
              onClick={onPublish}
              disabled={isPublishStored ? isBusy || saveBlocked !== null : isOff}
              title={isPublishStored ? (saveBlocked ?? undefined) : title}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** Publish, or Approve when a draft is stored; while it runs, what it is doing. */
function publishLabel(hasDraft: boolean, isPublishing: boolean): string {
  if (hasDraft) return isPublishing ? 'Approving…' : 'Approve';
  return isPublishing ? 'Publishing…' : 'Publish';
}
