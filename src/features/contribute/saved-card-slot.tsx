import { Suspense } from 'react';

import { ErrorBoundary } from '@/shared/ui/error-boundary';

import { lazyScreens, makeSavedCardAgain } from './lazy-screens';
import { useRideTrail } from './map/use-ride-trail';
import type { Recording } from './storage/recording-schema';
import type { Uploads } from './uploads/use-uploads';
import type { CreditsSheet } from './use-credits-sheet';

interface SavedCardSlotProps {
  recording: Recording;
  uploads: Uploads;
  /** Under the credits or the tutorial: out of reach, still in sight. */
  isOutOfReach: boolean;
  /** Opens the recording's own screen. */
  onOpen: (recordingId: string) => void;
  onClose: () => void;
  /** The map's credits, which the card's ⓘ opens. */
  credits: Pick<CreditsSheet, 'open' | 'buttonRef'>;
}

/**
 * The just-saved recording's card in its place on Record. Its code not here (offline before it was
 * kept), Record shows as it is: the ride is saved, and History has it.
 */
export function SavedCardSlot({
  recording,
  uploads,
  isOutOfReach,
  onOpen,
  onClose,
  credits,
}: SavedCardSlotProps) {
  // The ride's screen, one tap away, reads it anyway.
  const trail = useRideTrail(recording.id, recording);
  const handleFailure = () => {
    makeSavedCardAgain();
    onClose();
  };
  return (
    <div inert={isOutOfReach} className="contents">
      <ErrorBoundary fallback={null} onCatch={handleFailure}>
        <Suspense fallback={null}>
          <lazyScreens.savedCard
            // Each save's card opens as its own, its heading taking focus.
            key={recording.id}
            recording={recording}
            status={uploads.statusOf(recording)}
            trail={trail}
            onOpen={() => onOpen(recording.id)}
            onRetry={() => uploads.upload(recording)}
            onClose={onClose}
            onOpenCredits={credits.open}
            creditsButtonRef={credits.buttonRef}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
