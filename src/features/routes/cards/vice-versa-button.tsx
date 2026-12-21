import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { SwitchVerticalIcon } from '@/shared/ui/route-icons';

import { VICE_VERSA } from '../model/departures';

interface ViceVersaButtonProps {
  /** The way the list is showing (wayWord): a train's bound, else VICE_VERSA. */
  way: string;
  /** Where a tap leads (switchWord). */
  wayTo: string;
  /** False when the other way round has nothing drawn: it rests disabled. */
  isSwitchable: boolean;
  /** Whether the list is turned: pressed for a screen reader, and `data-back` for the suites. */
  isBack: boolean;
  /** Every route listed turned to its other way round, as the ends card's ⇅ turns one. */
  onSwitch: () => void;
  /** What the suites find it by: the map's, or the one in the bar a list at the top shows. */
  testId?: string;
}

/**
 * Vice Versa (4831:51276), floating on the map over the public map's route list: the Button's
 * Secondary, its words then ⇅ (switch-vertical). A tap turns every route listed the other way
 * round. Its words never change: a screen reader hears it pressed while the list is turned, and
 * after its name what a tap does, or on a train which bound is showing and where a tap leads.
 * `chooser-flip` to the suites.
 */
export function ViceVersaButton({
  way,
  wayTo,
  isSwitchable,
  isBack,
  onSwitch,
  testId = 'chooser-flip',
}: ViceVersaButtonProps) {
  const hintId = useId();
  // The hint stands beside the button, not in it, where it would join the button's name. Figma's
  // shadow-sm lies under it, as under every control floating on the map.
  return (
    <span className="flex rounded-full shadow-sm">
      <Button
        variant="secondary"
        size="large"
        label="Vice Versa"
        lastIcon={<SwitchVerticalIcon />}
        aria-describedby={hintId}
        aria-pressed={isBack}
        data-testid={testId}
        data-back={isBack}
        disabled={!isSwitchable}
        onClick={onSwitch}
      />
      <span id={hintId} className="sr-only">
        {way === VICE_VERSA ? 'turns every route round' : `${way} showing, turns to ${wayTo}`}
      </span>
    </span>
  );
}
