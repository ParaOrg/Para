import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { JeepIcon } from '@/shared/ui/route-icons';

import { VICE_VERSA } from '../model/departures';

interface HintuanCardCounterProps {
  /** "2 routes pass here". */
  count: string;
  /**
   * The way showing (wayWord) and where SWITCH leads (switchWord, its word); null with only loops
   * showing, which have no way back: no SWITCH.
   */
  words: { way: string; wayTo: string } | null;
  /** Whether the other way round is showing: `data-back` for the suites, and see HintuanCardCounter. */
  isBack: boolean;
  /** False when there is no box passed the other way; SWITCH then rests disabled. */
  canSwitch: boolean;
  onFlip: () => void;
}

/**
 * HintuanCardRouteCounter (3851:12206), across the join of the rows and the cards, 24 in.
 *
 * SWITCH says Vice Versa, as the map's control does: a screen reader hears it pressed while the
 * routes are turned, and after its name what a tap does. On a train its word is the other bound,
 * which changes as it turns, so it is not pressed: its hint says which bound shows and where a tap
 * leads. Disabled, with nothing to turn to, it is neither pressed nor described.
 */
export function HintuanCardCounter({
  count,
  words,
  isBack,
  canSwitch,
  onFlip,
}: HintuanCardCounterProps) {
  const hintId = useId();
  const isViceVersa = words?.wayTo === VICE_VERSA;
  return (
    <div className="absolute inset-x-0 -top-6 z-10 px-6">
      <div className="flex w-full items-center gap-2 rounded-full bg-surface py-3 pr-3 pl-4">
        <div className="flex min-w-0 flex-1 items-center gap-1 text-content-primary">
          <span aria-hidden className="size-5 shrink-0 *:size-full">
            <JeepIcon />
          </span>
          <p
            data-testid="card-count"
            className="min-w-0 flex-1 truncate font-sn-pro text-base/6 font-black"
          >
            {count}
          </p>
        </div>
        {words !== null && (
          <>
            <Button
              variant="special"
              size="small"
              label={words.wayTo}
              data-testid="card-flip"
              aria-describedby={canSwitch ? hintId : undefined}
              aria-pressed={isViceVersa && canSwitch ? isBack : undefined}
              data-back={isBack}
              disabled={!canSwitch}
              onClick={onFlip}
            />
            <span id={hintId} className="sr-only">
              {isViceVersa
                ? 'turns every route round'
                : `${words.way} showing, turns to ${words.wayTo}`}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
