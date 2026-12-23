import type { ContributionStart } from './actions/contribution-start';
import { OpenedActions } from './actions/opened-actions';
import { OpenedExtras } from './actions/opened-extras';
import { useAvailableStart } from './actions/use-available-start';
import { ContributionDetails } from './contribution-details';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

interface OpenedUploadProps {
  contribution: Contribution;
  /** Undefined while read, when the read failed, and once the upload is no longer available. */
  detail: ContributionDetail | undefined;
  isDetailLoading: boolean;
  detailError: string | null;
  /** Whether something new may be drawn from it. */
  isAvailable: boolean;
  /** Whether hidden uploads are listed: hiding one then leaves it open. */
  showHidden: boolean;
  onClose: () => void;
  onNotice: (text: string) => void;
  onStart: (start: ContributionStart) => void;
  /** A ride's row pointed at or focused, by its trail part, for the map; null when none is. */
  onHighlightRide: (piece: number | null) => void;
}

/** The upload opened from the list: what it says, and all that may be done with it. */
export function OpenedUpload({
  contribution,
  detail,
  isDetailLoading,
  detailError,
  isAvailable,
  showHidden,
  onClose,
  onNotice,
  onStart,
  onHighlightRide,
}: OpenedUploadProps) {
  const { startFrom, isStarting } = useAvailableStart({ onStart, onRefused: onNotice });
  return (
    <ContributionDetails
      contribution={contribution}
      detail={detail}
      isDetailLoading={isDetailLoading}
      detailError={detailError}
      isAvailable={isAvailable}
      onClose={onClose}
      actions={
        <OpenedActions
          contribution={contribution}
          detail={detail}
          isDetailLoading={isDetailLoading}
          isAvailable={isAvailable}
          showHidden={showHidden}
          onClose={onClose}
          onNotice={onNotice}
          isStarting={isStarting}
          onStart={startFrom}
          onHighlightRide={onHighlightRide}
        />
      }
      extras={
        <OpenedExtras
          contribution={contribution}
          detail={detail}
          isStarting={isStarting}
          onStart={startFrom}
        />
      }
    />
  );
}
