import { createContext, useState } from 'react';

import type { SheetRest } from './sheet-rests';

/** Whether the phone's sheet around this is a small bar, and the ways to that and back. */
export interface SmallSheet {
  isSmall: boolean;
  /** Where it goes when it is opened: what a pull or a press on the bar gives back. */
  had: Exclude<SheetRest, 'small'>;
  rest: SheetRest;
  onRest: (rest: SheetRest) => void;
}

/** As tall as its small bar, a phone's own foot under it (SMALL_PX). */
export const SMALL_FRAME = 'h-[calc(4.75rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))]';

/** What stands in no phone's sheet is never small. */
export const SmallSheetContext = createContext<SmallSheet>({
  isSmall: false,
  had: 'half',
  rest: 'half',
  onRest: () => undefined,
});

/**
 * How tall a phone's sheet stands. It opens again when `holds` changes, the step it is at or what
 * was chosen on the map: something new is there to be read. How tall it was is kept.
 */
export function useSmallSheet(isPhone: boolean, holds: unknown): SmallSheet {
  const [had, setHad] = useState<SmallSheet['had']>('half');
  const [isPulledDown, setIsPulledDown] = useState(false);
  const [held, setHeld] = useState<unknown>(holds);
  if (held !== holds) {
    setHeld(holds);
    setIsPulledDown(false);
  }
  const isSmall = isPhone && isPulledDown;
  return {
    isSmall,
    had,
    rest: isSmall ? 'small' : had,
    onRest: (rest) => {
      setIsPulledDown(rest === 'small');
      if (rest !== 'small') setHad(rest);
    },
  };
}
