import { DeleteUpload } from '../delete-upload';
import { HideUpload } from '../hide-upload';
import type { ContributionStart } from './contribution-start';
import { UseThisLine } from './use-this-line';
import type { Contribution, ContributionDetail } from '../../data/contributions-read';

interface OpenedActionsProps {
  contribution: Contribution;
  detail: ContributionDetail | undefined;
  isDetailLoading: boolean;
  /** Whether something new may be drawn from it. Hiding and deleting it stay either way. */
  isAvailable: boolean;
  /** Whether hidden uploads are listed: hiding one then leaves it open. */
  showHidden: boolean;
  onClose: () => void;
  onNotice: (text: string) => void;
  /** The database is being asked whether the upload may still be drawn from. */
  isStarting: boolean;
  onStart: (start: ContributionStart) => void;
  /** A ride's row pointed at or focused, by its trail part, for the map; null when none is. */
  onHighlightRide: (piece: number | null) => void;
}

/** What an editor may do with the opened upload: use its line, hide it, delete it. */
export function OpenedActions({
  contribution: c,
  detail,
  isDetailLoading,
  isAvailable,
  showHidden,
  onClose,
  onNotice,
  isStarting,
  onStart,
  onHighlightRide,
}: OpenedActionsProps) {
  return (
    <>
      {isAvailable && (
        <UseThisLine
          contribution={c}
          detail={detail}
          isDetailLoading={isDetailLoading}
          isStarting={isStarting}
          onStart={onStart}
          onHighlightRide={onHighlightRide}
        />
      )}
      <HideUpload
        contributionId={c.id}
        hiddenAt={c.hiddenAt}
        hiddenNote={c.hiddenNote}
        onChanged={(message, isHidden) => {
          onNotice(message);
          // Out of the list it was opened from, so it closes too.
          if (isHidden && !showHidden) onClose();
        }}
      />
      <DeleteUpload
        contributionId={c.id}
        onDeleted={() => {
          onClose();
          onNotice('Upload deleted from Para.');
        }}
      />
    </>
  );
}
