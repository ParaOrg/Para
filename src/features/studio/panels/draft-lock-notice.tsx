import { BusyButton } from '../common/busy-button';
import { PanelNote } from '../common/panel-note';
import { discardReadyMessage, discardWaitMessage, type OtherDiscard } from '../data/draft-discard';
import { lockMessage, type DraftLock } from '../data/draft-lock';

interface DraftLockNoticeProps {
  lock: DraftLock;
  onRetry: () => void;
  /** Another editor's draft: approving it as it stands, which any editor may. */
  onApprove?: () => void;
  isApproving?: boolean;
  /** Where the draft stands for discarding: after 7 days without a change, Discard; before, a line. */
  otherDiscard?: OtherDiscard | null;
  onDiscard?: () => void;
  isDiscarding?: boolean;
  /** Why Approve or Discard did nothing, in the editor's words. */
  error?: string | null;
  /** Approve again, offered when what it depends on could not be read. */
  onRetryApprove?: () => void;
}

const TONE = { checking: 'busy', unknown: 'warning', other: 'locked' } as const;

/**
 * Over a panel's buttons while another editor holds the draft (Figma 50:576): who is changing it,
 * and Approve, which publishes their draft as it stands. A draft left 7 days without a change
 * may also be discarded (Discard…, which asks first); a line says so, and before that from when.
 * Without `onApprove` and `onDiscard` the notes stand alone, over a panel with the buttons at its foot.
 */
export function DraftLockNotice({
  lock,
  onRetry,
  onApprove,
  isApproving = false,
  otherDiscard = null,
  onDiscard,
  isDiscarding = false,
  error = null,
  onRetryApprove,
}: DraftLockNoticeProps) {
  const isAnothers = lock.state === 'other';
  const canDiscard = isAnothers && otherDiscard?.state === 'ready' && onDiscard;
  return (
    <div className="flex w-full flex-col gap-2">
      <PanelNote
        tone={TONE[lock.state]}
        action={lock.state === 'unknown' ? { label: 'Try again', onPress: onRetry } : undefined}
      >
        {lockMessage(lock)}
      </PanelNote>
      {isAnothers && otherDiscard && (
        <PanelNote tone="wait">
          {otherDiscard.state === 'wait'
            ? discardWaitMessage(otherDiscard.from)
            : discardReadyMessage(otherDiscard.unchangedDays)}
        </PanelNote>
      )}
      {isAnothers && (onApprove || canDiscard) && (
        <div className="flex w-full gap-2 *:flex-1">
          {onApprove && (
            <BusyButton
              isBusy={isApproving}
              variant="secondary"
              size="small"
              label={isApproving ? 'Approving…' : 'Approve'}
              onClick={onApprove}
              disabled={isApproving || isDiscarding}
            />
          )}
          {canDiscard && (
            <BusyButton
              isBusy={isDiscarding}
              variant="plain"
              tone="error"
              size="small"
              label={isDiscarding ? 'Discarding…' : 'Discard…'}
              onClick={onDiscard}
              disabled={isDiscarding || isApproving}
            />
          )}
        </div>
      )}
      {error && (
        <PanelNote
          tone="problem"
          action={onRetryApprove && { label: 'Try again', onPress: onRetryApprove }}
        >
          {error}
        </PanelNote>
      )}
    </div>
  );
}
