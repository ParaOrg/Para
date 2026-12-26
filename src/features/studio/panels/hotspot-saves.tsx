import { Button } from '@/design-system/primitives/button';

import type { SaveIntent } from './save-intent';
import { BusyButton } from '../common/busy-button';
import type { ReviewAction } from '../data/review-commands';

interface HotspotSavesProps {
  /** The save under way, if any: its button says so. */
  busyIntent: SaveIntent | null;
  /** Why a save can't go yet; null when it can. */
  saveBlocked: string | null;
  onPublish: () => void;
  /** A draft is stored for it: Publish reads Approve, which publishes that draft. */
  hasDraft: boolean;
  /** The editor's own stored draft: Discard draft, which drops it. */
  onDiscard?: () => void;
  /** What is under way on the stored draft (useStoredDraft): its button says so. */
  draftBusy: ReviewAction | null;
  /** Published and unchanged, there is nothing to save: Unpublish stands in the saves' place. */
  onUnpublish?: () => void;
  isUnpublishing: boolean;
}

/** What a hotspot's details can be done with (the studio's Figma, G2), side by side. */
export function HotspotSaves({
  busyIntent,
  saveBlocked,
  onPublish,
  hasDraft,
  onDiscard,
  draftBusy,
  onUnpublish,
  isUnpublishing,
}: HotspotSavesProps) {
  const isBusy = busyIntent !== null || isUnpublishing || draftBusy !== null;
  const isPublishing = busyIntent === 'publish' || draftBusy === 'publish';
  const isOff = isBusy || saveBlocked !== null;
  const title = saveBlocked ?? undefined;
  return (
    <div className="flex shrink-0 flex-col gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 lg:px-5 lg:pb-5">
      <div className="flex gap-2 *:flex-1">
        {onUnpublish ? (
          <BusyButton
            isBusy={isUnpublishing}
            variant="secondary"
            label={isUnpublishing ? 'Unpublishing…' : 'Unpublish'}
            onClick={onUnpublish}
            disabled={isBusy}
          />
        ) : (
          <>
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
              label={publishLabel(hasDraft, isPublishing)}
              onClick={onPublish}
              disabled={isOff}
              title={title}
            />
          </>
        )}
      </div>
      {onDiscard && (
        <Button
          variant="plain"
          tone="error"
          size="small"
          label={draftBusy === 'discard' ? 'Discarding…' : 'Discard draft'}
          onClick={onDiscard}
          disabled={isBusy}
        />
      )}
    </div>
  );
}

/** Publish, or Approve when a draft is stored; while it runs, what it is doing. */
function publishLabel(hasDraft: boolean, isPublishing: boolean): string {
  if (hasDraft) return isPublishing ? 'Approving…' : 'Approve';
  return isPublishing ? 'Publishing…' : 'Publish';
}
