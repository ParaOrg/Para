import type { RefObject } from 'react';

import { useSheetAtTop } from '@/shared/ui/use-sheet-at-top';

import { isAlongBottom } from './explore-sheet-place';

/**
 * The explore cards' handle as BottomSheet's: gone at the screen's top, where the search's field
 * raises them, and fading on the way there and back (useSheetAtTop). At rest lower down their top
 * may come near the screen's on a phone on its side, and the handle stays.
 */
export function useExploreAtTop(own: RefObject<HTMLDivElement | null>, isRaised: boolean): void {
  useSheetAtTop(own, () => {
    const cards = own.current;
    const host = cards?.closest<HTMLElement>('[data-dock-host]');
    if (!cards || !host || !isAlongBottom(cards, host)) return false;
    return isRaised || cards.getAnimations().length > 0;
  });
}
