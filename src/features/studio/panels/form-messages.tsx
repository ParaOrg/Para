import type { ComponentProps } from 'react';

import { DraftAlert } from './draft-alert';
import type { SaveFailure } from './save-failure';
import { SaveNote } from './save-note';
import type { useStoredDraft } from './use-stored-draft';

interface FormMessagesProps {
  /** Why the form's last save did nothing, or may have. */
  failure: SaveFailure | null;
  onTryAgain: () => void;
  /** The form's saves can't be pressed now, and so neither can Try again. */
  isRetryOff: boolean;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishError: string | null;
  /** Keep my draft, where the form's foot does not have it already. */
  onKeep?: ComponentProps<typeof DraftAlert>['onKeep'];
}

/** What a form says of the last thing pressed in it: a save, or a step taken with its stored draft. */
export function FormMessages({
  failure,
  onTryAgain,
  isRetryOff,
  stored,
  unpublishError,
  onKeep,
}: FormMessagesProps) {
  return (
    <>
      {failure && (
        <SaveNote
          failure={failure}
          hasDraft={stored.footer.hasDraft}
          onTryAgain={onTryAgain}
          isRetryOff={isRetryOff || stored.footer.draftBusy !== null}
        />
      )}
      <DraftAlert error={unpublishError ?? stored.error} {...stored.keeping} onKeep={onKeep} />
    </>
  );
}
