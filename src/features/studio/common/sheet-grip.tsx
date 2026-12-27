import { use } from 'react';

import { SmallSheetContext } from './small-sheet';
import { useSheetPull } from './use-sheet-pull';

interface SheetGripProps {
  /** Off where the sheet is as tall as what it holds, with no more of it to show. */
  hasFull?: boolean;
  /** What the sheet holds, as its handle names it. */
  holds?: 'form' | 'list' | 'recording' | 'place';
}

/**
 * The handle of a phone's sheet: pressed, it gives the sheet more of the screen or the map; pulled
 * up it does the first, and pulled down it leaves the small bar in the end (SheetBar).
 */
export function SheetGrip({ hasFull = true, holds = 'form' }: SheetGripProps) {
  const { had, rest, onRest } = use(SmallSheetContext);
  const isOpen = !hasFull || had === 'full';
  const pressed = hasFull ? (isOpen ? 'half' : 'full') : 'small';
  const from = rest === 'full' && !hasFull ? 'half' : rest;
  const pull = useSheetPull({ had, rest: from, onRest, hasFull, pressed });
  return (
    <button
      type="button"
      data-sheet-grip
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Show more of the map' : `Show more of the ${holds}`}
      {...pull}
      className="flex h-6 w-full shrink-0 touch-none justify-center rounded-t-3xl pt-2"
    >
      <span aria-hidden className="h-1 w-10 rounded-full bg-para-border-strong" />
    </button>
  );
}
