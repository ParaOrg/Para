import type { Ref } from 'react';

import { usePullDown } from '../common/use-pull-down';

interface CardGrabberProps {
  /** The id of what it folds away: the recording card. */
  controls: string;
  onFold: () => void;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The bar on the recording card's top edge: a tap, or a short pull down, folds the card. It takes
 * taps over the card's whole top edge, not on the 5 px it draws.
 */
export function CardGrabber({ controls, onFold, ref }: CardGrabberProps) {
  const pull = usePullDown(onFold);
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Hide the recording card"
      aria-expanded
      aria-controls={controls}
      onClick={onFold}
      {...pull}
      className="-mx-4 -mt-2.5 -mb-3 flex touch-none justify-center rounded-t-4xl pt-2.5 pb-3"
    >
      <span aria-hidden className="h-1.25 w-9 rounded-full bg-border-secondary" />
    </button>
  );
}
