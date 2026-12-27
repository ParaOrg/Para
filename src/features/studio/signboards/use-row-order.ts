import { useState, type KeyboardEvent, type PointerEvent } from 'react';

interface Drag {
  key: string;
  from: number;
  /** Where the row would land. */
  to: number;
  /** How far the pointer has taken it, in px. */
  by: number;
  startY: number;
  /** One row and the gap under it, in px. */
  step: number;
}

interface RowOrderOptions {
  keys: readonly string[];
  isDisabled: boolean;
  /** Moves a row by so many places: up below 0, down above it. */
  onMove: (key: string, places: number) => void;
}

const STEP_KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * Rows put in order by their handles: dragged, with a mouse or a finger, or moved a place at a
 * time by the up and down arrows. `offsetOf` is how far a row stands from its own place while one
 * is dragged; `onMove` hears how many places it was taken. An arrow asks for one place from wherever
 * the row is by then, which a second quick press may come too soon to see here.
 */
export function useRowOrder({ keys, isDisabled, onMove }: RowOrderOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);

  const handleProps = (key: string) => ({
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Escape' && drag) {
        event.preventDefault();
        setDrag(null);
        return;
      }
      const step = STEP_KEYS[event.key];
      if (step === undefined) return;
      event.preventDefault();
      if (!isDisabled) onMove(key, step);
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const row = event.currentTarget.closest('li');
      if (isDisabled || event.button !== 0 || !row) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const next = row.nextElementSibling ?? row.previousElementSibling;
      const step = next
        ? Math.abs(next.getBoundingClientRect().top - row.getBoundingClientRect().top)
        : row.offsetHeight;
      const from = keys.indexOf(key);
      setDrag({ key, from, to: from, by: 0, startY: event.clientY, step });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (drag?.key !== key) return;
      const by = event.clientY - drag.startY;
      const to = Math.min(Math.max(drag.from + Math.round(by / drag.step), 0), keys.length - 1);
      setDrag({ ...drag, by, to });
    },
    onPointerUp: () => {
      if (drag?.key !== key) return;
      setDrag(null);
      if (drag.to !== drag.from) onMove(key, drag.to - drag.from);
    },
    onPointerCancel: () => setDrag(null),
  });

  const offsetOf = (key: string): number => {
    if (!drag) return 0;
    if (key === drag.key) return drag.by;
    const index = keys.indexOf(key);
    if (index > drag.from && index <= drag.to) return -drag.step;
    if (index < drag.from && index >= drag.to) return drag.step;
    return 0;
  };

  return { draggedKey: drag?.key ?? null, handleProps, offsetOf };
}
