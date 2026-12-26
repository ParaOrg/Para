import type { ComponentProps } from 'react';

import { DraftAlert } from './draft-alert';
import type { SaveFailure } from './save-failure';
import { SaveNote } from './save-note';
import type { useStoredDraft } from './use-stored-draft';

interface FormMessagesProps {
  /** Why the form's last save did nothing, or may have. */
  failure: SaveFailure | null;
  onTryAgain: () => void;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishError: string | null;
  /** Keep my draft, where the form's foot does not have it already. */
  onKeep?: ComponentProps<typeof DraftAlert>['onKeep'];
}

/** What a form says of the last thing pressed in it: a save, or a step taken with its stored draft. */
export function FormMessages({
  failure,
  onTryAgain,
  stored,
  unpublishError,
  onKeep,
}: FormMessagesProps) {
  return (
    <>
      {failure && (
        <SaveNote failure={failure} hasDraft={stored.footer.hasDraft} onTryAgain={onTryAgain} />
      )}
      <DraftAlert error={unpublishError ?? stored.error} {...stored.keeping} onKeep={onKeep} />
    </>
  );
}
