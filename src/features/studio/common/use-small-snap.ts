import { useEffectEvent, useLayoutEffect, useState } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { HALF } from './sheet-rests';
import { useIsPhoneScreen } from './use-is-phone-screen';

/**
 * A BottomSheet whose lowest is the small bar: its height, whether it stands at the bar, and the
 * way back to the height it had. One that comes up, for something chosen, is never small, though
 * the sheet it takes the place of was and the two share a height; nor is one chosen on the map
 * again (`chosen` changes).
 */
export function useSmallSnap({ snap, onSnap }: SheetHeight, isShown: boolean, chosen?: unknown) {
  const isPhone = useIsPhoneScreen();
  const [had, setHad] = useState<SheetHeight['snap']>(HALF);
  if (snap !== 'low' && snap !== had) setHad(snap);
  const isUp = isPhone && isShown;
  const openIfSmall = useEffectEvent(() => {
    if (snap === 'low') onSnap(HALF);
  });
  useLayoutEffect(() => {
    if (isUp) openIfSmall();
  }, [isUp, chosen]);
  const isSmall = isPhone && snap === 'low';
  // Pulled up a little from the bar it goes to half: less would show little more than the bar does.
  const handleSnap: SheetHeight['onSnap'] = (next) =>
    onSnap(isSmall && typeof next === 'number' ? Math.max(next, HALF) : next);
  return {
    isPhone,
    isSmall,
    height: { snap, onSnap: handleSnap },
    open: () => onSnap(had),
  };
}
