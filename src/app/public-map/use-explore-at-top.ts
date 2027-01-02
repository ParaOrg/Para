import { useRef, type RefObject } from 'react';

import { useSheetAtTop } from '@/shared/ui/use-sheet-at-top';

import { isAlongBottom } from './explore-sheet-place';

/**
 * The explore cards' handle as BottomSheet's: gone at the screen's top, where the search's field
 * raises them, and fading on the way there and back (useSheetAtTop). In any other move their top may
 * come near the screen's too, on a phone on its side, and the handle stays. Called after
 * useRaiseGlide, whose glide it follows.
 */
export function useExploreAtTop(own: RefObject<HTMLDivElement | null>, isRaised: boolean): void {
  // From a raise until the glide back down has ended.
  const isFromTop = useRef(false);
  const canReach = () => {
    const cards = own.current;
    const host = cards?.closest<HTMLElement>('[data-dock-host]');
    if (!cards || !host || !isAlongBottom(cards, host)) return false;
    isFromTop.current = isRaised || (isFromTop.current && cards.getAnimations().length > 0);
    return isFromTop.current;
  };
  useSheetAtTop(own, canReach, isRaised);
}
