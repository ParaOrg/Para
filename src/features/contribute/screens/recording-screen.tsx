import { useEffect, useRef, type ReactNode, type Ref } from 'react';

import { CreditsButton } from '@/features/routes/map/credits-button';

import { RecordingNotice, type RecordingNoticeProps } from './recording-notice';
import { RecordingPanel, type RecordingPanelProps } from './recording-panel';
import { RecordingTint, type RecordingTintState } from './recording-tint';
import { useHeightVar } from '../common/use-height-var';
import type { Mode } from '../recorder/recording-rules';

interface RecordingScreenProps
  extends
    Omit<RecordingPanelProps, 'pauseRef' | 'isLocationLost'>,
    Omit<RecordingNoticeProps, 'onSwitchToSakay' | 'onFinish' | 'onAnswered' | 'isStoodAside'> {
  /** Focus Pause as the screen opens, not its heading: back from the Save form's Resume. */
  shouldFocusPause: boolean;
  /** The ⓘ: opens the map's credits, the Map Data Source sheet. */
  onOpenCredits: () => void;
  /** The ⓘ, for focus to come back to when the credits close. */
  creditsButtonRef: Ref<HTMLButtonElement>;
  /** Over the card, folded or not: the Add a stop note pill after a flag. */
  pill?: ReactNode;
}

const TINT = { walk: 'lakad', ride: 'sakay' } satisfies Record<Mode, RecordingTintState>;

/**
 * While recording, or paused (5469:32423 on 5448:5552): the map's edges tinted for the state and
 * the recording card, 16 in and 40 over the screen's foot, with what the contributor should know or
 * answer over it, and the map's ⓘ under it. Nothing here throws the ride away: Discard is the
 * Save form's.
 */
export function RecordingScreen({
  shouldFocusPause,
  isLimitNear,
  locationProblem,
  isSakayAsked,
  onStayOnLakad,
  onOpenCredits,
  creditsButtonRef,
  pill,
  ...panel
}: RecordingScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stackRef = useHeightVar('--stack-room');
  const pauseRef = useRef<HTMLButtonElement>(null);
  const { isPaused, isFolded } = panel;
  // Focus, once, as the screen opens: the heading, a screen reader starting at its top; back from
  // the Save form Pause, where the contributor was, unless the card is folded away.
  useEffect(() => {
    (shouldFocusPause && !isFolded ? pauseRef.current : headingRef.current)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change of the prop alone must not move focus
  }, []);

  return (
    <>
      <RecordingTint state={isPaused ? 'paused' : TINT[panel.mode]} />
      <section
        ref={stackRef}
        aria-labelledby="recording-heading"
        // The stack takes no taps itself, only what it holds; its padding is the map's.
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 px-4 pb-[calc(0.375rem+max(2.125rem,env(safe-area-inset-bottom)))] *:pointer-events-auto"
      >
        <h1 id="recording-heading" ref={headingRef} tabIndex={-1} className="sr-only">
          {isPaused ? 'Recording paused' : 'Recording a route'}
        </h1>
        {pill}
        <RecordingNotice
          isLimitNear={isLimitNear && !isPaused}
          locationProblem={locationProblem}
          isSakayAsked={isSakayAsked}
          onStayOnLakad={onStayOnLakad}
          onSwitchToSakay={panel.onModeSwitch}
          onFinish={panel.onFinish}
          onAnswered={() => headingRef.current?.focus()}
          // The pill has its place for its five seconds: with both, the map's buttons would have
          // no room on a short phone.
          isStoodAside={Boolean(pill)}
        />
        <RecordingPanel {...panel} isLocationLost={locationProblem !== null} pauseRef={pauseRef} />
      </section>
      {/* The map's ⓘ, 12 in from the frame's left and foot, over the stack's padding; lifted over
          the gesture bar where the phone has one, so the bar does not take its taps. */}
      <div className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-20 flex">
        <CreditsButton ref={creditsButtonRef} onClick={onOpenCredits} />
      </div>
    </>
  );
}
