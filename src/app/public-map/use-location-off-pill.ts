import { useEffect, useState } from 'react';

/**
 * Whether "Location is off" stands under the field (Figma frame 5, 5390:3137): with nothing typed
 * and no fix, once a visit. It goes for good as location comes on, or as what it stands over goes
 * (something typed, the search put away); in memory only, so a reload is a new visit.
 *
 * A browser that already allows location (`isGranted`) is asked for it as the map opens
 * (useOpeningCamera): there it is on its way, not off, so nothing is said of it.
 */
export function useLocationOffPill(
  isBeforeTyping: boolean,
  hasFix: boolean,
  isGranted: () => Promise<boolean>,
): boolean {
  const [isOff, setIsOff] = useState(false);
  const [hasShown, setHasShown] = useState(false);
  const [isOver, setIsOver] = useState(false);
  useEffect(() => {
    let isGone = false;
    void isGranted().then((isAllowed) => {
      if (!isGone) setIsOff(!isAllowed);
    });
    return () => {
      isGone = true;
    };
  }, [isGranted]);

  const isShown = isOff && !hasFix && isBeforeTyping && !isOver;
  if (isShown && !hasShown) setHasShown(true);
  if (hasShown && !isShown && !isOver) setIsOver(true);
  return isShown;
}
