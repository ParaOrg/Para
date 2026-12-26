import { useRef, type PointerEvent } from 'react';

/** A finger has to take the handle this far for it to be a drag. */
const DRAG_PX = 24;

interface SheetToggleProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/**
 * The handle of a phone's drawing sheet: pressed, or dragged up or down, it opens the sheet on the
 * points or puts it back to its summary.
 */
export function SheetToggle({ isOpen, onOpenChange }: SheetToggleProps) {
  const from = useRef<number | null>(null);
  const handleDown = (event: PointerEvent<HTMLButtonElement>) => {
    from.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  // A drag says which way; a press alone is the click that follows it.
  const handleUp = (event: PointerEvent<HTMLButtonElement>) => {
    const moved = from.current === null ? 0 : event.clientY - from.current;
    from.current = Math.abs(moved) >= DRAG_PX ? event.clientY : null;
    if (from.current !== null) onOpenChange(moved < 0);
  };
  const handleClick = () => {
    if (from.current === null) onOpenChange(!isOpen);
    from.current = null;
  };
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Hide the points' : 'Show the points'}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onClick={handleClick}
      className="-mt-2 -mb-4 flex h-8 w-full shrink-0 touch-none justify-center pt-2"
    >
      <span aria-hidden className="h-1 w-10 rounded-full bg-para-border-strong" />
    </button>
  );
}
