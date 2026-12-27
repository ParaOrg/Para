import { useEffect, useRef, useState } from 'react';

import { stillLeft, type BoxLeft } from '../data/boxes-left';
import { subscribePlaceChecked } from '../data/review-events';
import { useRetryBoxesLeftMutation } from '../data/use-review-query';

interface Told {
  left: BoxLeft[];
  /** Raised each time there is something to say, the same words again too. */
  saying: number;
  /** Try again left none of them. */
  isUpdated: boolean;
}

/** What boxesLeftMessage says: the boxes a publish could not update at their place, and Try again. */
export interface BoxesLeftState extends Told {
  isRetrying: boolean;
  onRetry: () => void;
}

/**
 * The boxes publishes left at their places (place-publish.ts), heard from whichever card or panel
 * the publish was pressed on, and Try again, which redoes those boxes and no others. `onRetried`:
 * the map's routes and places are read again.
 */
export function useBoxesLeft(onRetried: () => void): BoxesLeftState {
  const [told, setTold] = useState<Told>({ left: [], saying: 0, isUpdated: false });
  useEffect(
    () =>
      subscribePlaceChecked((news) =>
        setTold((last) => {
          const left = stillLeft(last.left, news);
          const isSaid = news.left.length > 0 || news.isRetry;
          return {
            left,
            saying: last.saying + (isSaid ? 1 : 0),
            isUpdated: news.isRetry && left.length === 0,
          };
        }),
      ),
    [],
  );
  const retry = useRetryBoxesLeftMutation();
  // The button can be pressed again while its message is still up, before the next render.
  const isPressed = useRef(false);
  const onRetry = () => {
    if (isPressed.current) return;
    isPressed.current = true;
    retry.mutate(told.left, {
      onSettled: () => {
        isPressed.current = false;
        onRetried();
      },
    });
  };
  return { ...told, isRetrying: retry.isPending, onRetry };
}
