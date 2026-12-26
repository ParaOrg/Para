import { useCallback, type RefObject } from 'react';

import type { BorrowPart } from '@/features/routes/model/direction-row-schema';

import type { Picking } from './drawing-types';

/** Extend's part whose Keep button is pointed at, shown on the map; null for neither. */
export function useShownPart(
  pickingRef: RefObject<Picking | null>,
  setPicking: (picking: Picking | null) => void,
) {
  return useCallback(
    (part: BorrowPart | null) => {
      const picking = pickingRef.current;
      if (!picking || (picking.shownPart ?? null) === part) return;
      const next = { ...picking, shownPart: part };
      pickingRef.current = next;
      setPicking(next);
    },
    [pickingRef, setPicking],
  );
}
