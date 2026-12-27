import { useEffect, useEffectEvent, type RefObject } from 'react';

/** An arrow key's step in metres, and with Shift held. */
const STEP_M = 1;
const LONG_STEP_M = 10;

const ARROWS: Partial<Record<string, readonly [east: number, north: number]>> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

interface MarkKeys {
  /** An arrow key, in metres; `isRepeat` while it is held down. */
  onStep: (east: number, north: number, isRepeat: boolean) => void;
  /** The arrow key let go, or the focus gone from the mark. */
  onStepEnd: () => void;
  onDelete: () => void;
}

/**
 * A mark on the map moved by the arrow keys, and deleted by Delete or Backspace, while it has the
 * focus. Bound natively on its `button`: an arrow key that reached the map would pan it.
 */
export function useMarkKeys(
  button: RefObject<HTMLButtonElement | null>,
  { onStep, onStepEnd, onDelete }: MarkKeys,
): void {
  const keyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const arrow = ARROWS[e.key];
    const isDelete = e.key === 'Delete' || e.key === 'Backspace';
    if (!arrow && !isDelete) return;
    e.preventDefault();
    e.stopPropagation();
    const metres = e.shiftKey ? LONG_STEP_M : STEP_M;
    if (arrow) onStep(arrow[0] * metres, arrow[1] * metres, e.repeat);
    else if (!e.repeat) onDelete();
  });
  const stepEnd = useEffectEvent(onStepEnd);

  useEffect(() => {
    const el = button.current;
    if (!el) return;
    const handleKeyDown = (e: KeyboardEvent) => keyDown(e);
    const handleKeyUp = (e: KeyboardEvent) => {
      if (ARROWS[e.key]) stepEnd();
    };
    const handleBlur = () => stepEnd();
    el.addEventListener('keydown', handleKeyDown);
    el.addEventListener('keyup', handleKeyUp);
    el.addEventListener('blur', handleBlur);
    return () => {
      el.removeEventListener('keydown', handleKeyDown);
      el.removeEventListener('keyup', handleKeyUp);
      el.removeEventListener('blur', handleBlur);
    };
  }, [button]);
}
