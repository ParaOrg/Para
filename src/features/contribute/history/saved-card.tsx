import { useId, type Ref } from 'react';

import { Button } from '@/design-system/primitives/button';
import { CreditsButton } from '@/features/routes/map/credits-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';
import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { HistoryCard } from './history-card';
import { storedFactsOf, type RideFacts } from './ride-facts';
import { savedCardWordsOf } from './saved-card-words';
import { useIsOnline } from './use-is-online';
import { useTrailPicturesQuery } from './use-trail-pictures-query';
import { CheckIcon } from '../common/history-icons';
import { useHeightVar } from '../common/use-height-var';
import { useRideTrail } from '../map/use-ride-trail';
import type { Recording } from '../storage/recording-schema';
import { TOOLBAR_FOOT, TOOLBAR_ROOM } from '../toolbar/toolbar-place';
import type { UploadStatus } from '../uploads/upload-state';

interface SavedCardProps {
  recording: Recording;
  status: UploadStatus;
  /** Opens the recording's own screen. */
  onOpen: () => void;
  onRetry: () => void;
  /** Done, or Later: back to Start. */
  onClose: () => void;
  /** The ⓘ: opens the map's credits, the Map Data Source sheet. */
  onOpenCredits: () => void;
  /** The ⓘ, for focus to come back to when the credits close. */
  creditsButtonRef?: Ref<HTMLButtonElement>;
}

/**
 * After a save (3d, 5449:8398): over the map, the recording's own card as History has it, its
 * upload's line changing as it goes. An upload only the contributor can mend turns it to Not
 * uploaded yet (3e, 5449:8686), with Try again.
 */
export function SavedCard({
  recording,
  status,
  onOpen,
  onRetry,
  onClose,
  onOpenCredits,
  creditsButtonRef,
}: SavedCardProps) {
  const ids = useId();
  const headingRef = useFocusHeading();
  const stackRef = useHeightVar('--stack-room');
  const isOnline = useIsOnline();
  const pictures = useTrailPicturesQuery();
  const picture = pictures.data?.get(recording.id) ?? null;
  // Drawn by the card when there is no picture; the ride's screen, one tap away, reads it anyway.
  const trail = useRideTrail(recording.id, recording);
  const stored = storedFactsOf(recording);
  const facts: RideFacts | null = stored && { ...stored, trail };
  const words = savedCardWordsOf(status, isOnline);

  return (
    <div
      ref={stackRef}
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-3 px-2',
        TOOLBAR_FOOT,
      )}
    >
      <section
        aria-labelledby={`${ids}-title`}
        className="pointer-events-auto flex flex-col items-center gap-3.5 rounded-4xl bg-surface px-2 pt-5 pb-4 font-sn-pro text-content-primary shadow-large"
      >
        <span
          aria-hidden
          className={cn(
            'flex size-12 items-center justify-center rounded-full *:size-6.5',
            words.hasFailed
              ? 'bg-orange-100 text-content-warning'
              : 'bg-surface-success text-content-success',
          )}
        >
          {words.hasFailed ? <InformationIcon /> : <CheckIcon />}
        </span>
        <div className="flex flex-col gap-0.5 px-4 text-center">
          <h1
            id={`${ids}-title`}
            ref={headingRef}
            tabIndex={-1}
            className="text-xl/7 font-bold focus:outline-none"
          >
            {words.title}
          </h1>
          {/* Said as it changes: the upload can fail while the card shows. */}
          <p aria-live="polite" className="text-sm/5 text-content-secondary">
            {words.text}
          </p>
        </div>
        <ul aria-label="The recording" className="w-full">
          <HistoryCard
            recording={recording}
            status={status}
            facts={facts}
            picture={picture}
            isOnline={isOnline}
            onOpen={onOpen}
            onRetry={onRetry}
          />
        </ul>
        {/* Over the card's shadow, whose room reaches past the gap. */}
        <div className="relative flex w-full gap-2 px-2 *:flex-1">
          {words.canRetry ? (
            <>
              <Button variant="secondary" label="Later" onClick={onClose} />
              <Button variant="primary" label="Try again" onClick={onRetry} />
            </>
          ) : (
            <>
              <Button variant="secondary" label="See it" onClick={onOpen} />
              <Button variant="primary" label="Done" onClick={onClose} />
            </>
          )}
        </div>
      </section>
      {/* The page's toolbar stands here, and the map's ⓘ where Start has it. */}
      <div aria-hidden className={TOOLBAR_ROOM} />
      <div className="pointer-events-auto absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 flex">
        <CreditsButton ref={creditsButtonRef} onClick={onOpenCredits} />
      </div>
    </div>
  );
}
