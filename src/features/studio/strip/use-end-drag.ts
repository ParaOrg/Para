import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';

import { metresAfterKey, onStep, type PartEnd, type PartRange } from './part-range';
import { EDGE_PX } from './strip-layout';

interface EndDrag {
  trackRef: RefObject<HTMLElement | null>;
  /** How long the line is on the strip, in pixels, and in metres. */
  linePx: number;
  totalM: number;
  part: PartRange;
  onMove: (end: PartEnd, metres: number) => void;
}

/**
 * The strip's two handles under a mouse, a finger and the keyboard. A drag rests on every 50 m; an
 * arrow key moves an end 50 m from wherever it is.
 */
export function useEndDrag({ trackRef, linePx, totalM, part, onMove }: EndDrag) {
  // From the middle of the handle to where it was taken, so taking hold of it moves nothing.
  const gripM = useRef(0);
  const metresOf = (end: PartEnd) => (end === 'from' ? part.fromM : part.toM);
  const metresUnder = (event: PointerEvent) => {
    const left = trackRef.current?.getBoundingClientRect().left ?? 0;
    return ((event.clientX - left - EDGE_PX) / Math.max(1, linePx)) * totalM;
  };
  return (end: PartEnd) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      gripM.current = metresUnder(event) - metresOf(end);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId))
        onMove(end, onStep(metresUnder(event) - gripM.current, totalM));
    },
    onKeyDown: (event: KeyboardEvent) => {
      const metres = metresAfterKey(event.key, metresOf(end), totalM);
      if (metres === null) return;
      event.preventDefault();
      onMove(end, metres);
    },
  });
}
