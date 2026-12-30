import { useCallback, useLayoutEffect, useState } from 'react';

import { takeOpeningLoaderAway } from './opening-loader';

interface FirstScreen {
  /** The page's first screen is drawn: what it does not need, the map first, may be fetched. */
  isFirstScreenUp: boolean;
  /** Told once sign-in is drawn. A stable reference. */
  markGateUp: () => void;
}

/**
 * Whether the page's first screen is up: `isRecorderUp` for a signed-in phone, once what it holds is
 * read, and once sign-in's code is here for any other. The opening loader stands until then.
 */
export function useFirstScreen(isRecorderUp: boolean): FirstScreen {
  const [isGateUp, setIsGateUp] = useState(false);
  const isFirstScreenUp = isRecorderUp || isGateUp;
  // Before the paint, so the loader and the screen never show together.
  useLayoutEffect(() => {
    if (isFirstScreenUp) takeOpeningLoaderAway();
  }, [isFirstScreenUp]);
  const markGateUp = useCallback(() => setIsGateUp(true), []);
  return { isFirstScreenUp, markGateUp };
}
