import { cn } from '@/shared/utils/cn';
import { rideClockTime, rideTimeInWords, type RideClock } from '@/shared/utils/ride-clock';

import './ride-icons.css';

interface RideSignProps {
  ride: RideClock;
  /** Back to Record, where the ride is paused, resumed and stopped. */
  onClick: () => void;
}

const WORD = { recording: 'Recording', paused: 'Paused' } satisfies Record<
  RideClock['state'],
  string
>;

const LOOK = {
  recording: 'bg-bg-fill-inverse text-text-on-fill',
  paused: 'bg-bg-surface text-text-primary',
} satisfies Record<RideClock['state'], string>;

/**
 * Figma's RideSign (5417:4050): over the map while a ride records or is paused, and the way back to
 * it. Its name carries the time to the minute, and it is no live region: a screen reader with the
 * sign in focus says a name again when it changes, which the clock's own would do every second.
 */
export function RideSign({ ride, onClick }: RideSignProps) {
  const { state, elapsedSeconds } = ride;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${WORD[state]}, ${rideTimeInWords(elapsedSeconds)}. Back to Record`}
      className={cn(
        'relative flex h-10 items-center gap-2 rounded-full pr-2.5 pl-3.5 font-sn-pro text-base-lower/6 font-semibold whitespace-nowrap shadow-large',
        LOOK[state],
      )}
    >
      {/* Drawn over the sign, not as its border, so both states keep the same insides. */}
      {state === 'paused' && (
        <span aria-hidden className="absolute inset-0 rounded-full border-1-5 border-stroke-dark" />
      )}
      {state === 'recording' ? (
        <span aria-hidden className="size-3 rounded-full bg-recording-fill-inverse" />
      ) : (
        <span aria-hidden className="ride-icon ride-icon-pause size-4.5" />
      )}
      <span className="tabular-nums">
        {WORD[state]} · {rideClockTime(elapsedSeconds)}
      </span>
      <span aria-hidden className="ride-icon ride-icon-next size-4.5" />
    </button>
  );
}
