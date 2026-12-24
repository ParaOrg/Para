import type { Ref } from 'react';

import { Button } from '@/design-system/primitives/button';
import { CreditsButton } from '@/features/routes/map/credits-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

import { PlayIcon } from './play-icon';
import { RecordingCard } from './recording-card';
import { FinishIcon } from './tracking-icons';
import { BackToMapButton } from '../common/back-to-map-button';
import { useHeightVar } from '../common/use-height-var';
import type { RecordingFigures } from '../recorder/recording-figures';
import type { Mode } from '../recorder/recording-rules';

interface UnfinishedScreenProps {
  figures: RecordingFigures;
  mode: Mode;
  onResume: () => void;
  onStop: () => void;
  /** The map's ⓘ: opens its credits, the Map Data Source sheet. */
  onOpenCredits: () => void;
  /** For focus to come back to when the credits close. */
  creditsButtonRef: Ref<HTMLButtonElement>;
}

/**
 * A recording was left open when the page closed: carry on with it, or stop it where it was. No
 * Figma frame of its own: the recording card, paused, with Resume and Stop, under a card that says
 * why, and the map's ⓘ over them both.
 */
export function UnfinishedScreen({
  figures,
  mode,
  onResume,
  onStop,
  onOpenCredits,
  creditsButtonRef,
}: UnfinishedScreenProps) {
  const headingRef = useFocusHeading();
  const stackRef = useHeightVar('--stack-room');
  return (
    <>
      <BackToMapButton />
      <section
        ref={stackRef}
        aria-labelledby="unfinished-heading"
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 px-4 pb-[calc(1.5rem+max(2.125rem,env(safe-area-inset-bottom)))]"
      >
        {/* The map's ⓘ, its licences' credit, 12 in from the frame's left and 12 over the cards,
            as it rides over a card on the public map; MapLibre's corner one steps aside. Out of
            the stack's flow, so the room kept for it (--stack-room) is the cards' alone. */}
        <div className="absolute bottom-full left-3 mb-3 flex">
          <CreditsButton ref={creditsButtonRef} onClick={onOpenCredits} />
        </div>
        <div className="rounded-4xl bg-surface px-4 pt-4 pb-2 font-sn-pro text-content-primary">
          <h1
            id="unfinished-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-xl/7 font-bold focus:outline-none"
          >
            A recording was left open
          </h1>
          <p className="py-2 text-base/6">
            Resume it, and the time since its last fix is logged as a gap, or stop it where it was.
          </p>
        </div>
        <RecordingCard figures={figures} mode={mode} status="paused">
          <div className="flex gap-2 *:flex-1">
            <Button
              variant="primary"
              size="large"
              firstIcon={<PlayIcon />}
              label="Resume"
              onClick={onResume}
            />
            <Button
              variant="secondary"
              size="large"
              firstIcon={<FinishIcon />}
              label="Stop"
              onClick={onStop}
            />
          </div>
        </RecordingCard>
      </section>
    </>
  );
}
