import { useRef, type PointerEvent } from 'react';

/** A finger has to take the grip this far for it to be a drag. */
const DRAG_PX = 24;

interface SheetGripProps {
  isTall: boolean;
  onTallChange: (isTall: boolean) => void;
  /** What the sheet holds, as its handle names it. */
  holds?: 'form' | 'list' | 'recording';
}

/** The handle of a phone's sheet: pressed, or dragged up or down, it gives the sheet more of the screen or the map. */
export function SheetGrip({ isTall, onTallChange, holds = 'form' }: SheetGripProps) {
  const from = useRef<number | null>(null);
  const wasDragged = useRef(false);
  const handleDown = (event: PointerEvent<HTMLButtonElement>) => {
    from.current = event.clientY;
    wasDragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  // A drag says which way; a press alone is the click that follows it.
  const handleUp = (event: PointerEvent<HTMLButtonElement>) => {
    const moved = from.current === null ? 0 : event.clientY - from.current;
    from.current = null;
    wasDragged.current = Math.abs(moved) >= DRAG_PX;
    if (wasDragged.current) onTallChange(moved < 0);
  };
  const handleClick = () => {
    if (!wasDragged.current) onTallChange(!isTall);
    wasDragged.current = false;
  };
  return (
    <button
      type="button"
      aria-expanded={isTall}
      aria-label={isTall ? 'Show more of the map' : `Show more of the ${holds}`}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onClick={handleClick}
      className="flex h-6 w-full shrink-0 touch-none justify-center rounded-t-3xl pt-2"
    >
      <span aria-hidden className="h-1 w-10 rounded-full bg-para-border-strong" />
    </button>
  );
}
