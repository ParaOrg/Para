import { use } from 'react';

import { SmallSheetContext } from '../common/small-sheet';
import { useSheetPull } from '../common/use-sheet-pull';

interface SheetToggleProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/**
 * The handle of a phone's drawing sheet: pressed, or pulled up or down, it opens the sheet on the
 * points or puts it back to its summary, and pulled down from that leaves its small bar.
 */
export function SheetToggle({ isOpen, onOpenChange }: SheetToggleProps) {
  const { onRest } = use(SmallSheetContext);
  const pull = useSheetPull({
    had: isOpen ? 'full' : 'half',
    rest: isOpen ? 'full' : 'half',
    // Which of the two it was stays the drawing's: the bar opens the sheet as it left it.
    onRest: (rest) => (rest === 'small' ? onRest(rest) : onOpenChange(rest === 'full')),
    hasFull: true,
    pressed: isOpen ? 'half' : 'full',
  });
  return (
    <button
      type="button"
      data-sheet-grip
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Hide the points' : 'Show the points'}
      {...pull}
      className="-mt-2 -mb-4 flex h-8 w-full shrink-0 touch-none justify-center pt-2"
    >
      <span aria-hidden className="h-1 w-10 rounded-full bg-para-border-strong" />
    </button>
  );
}
