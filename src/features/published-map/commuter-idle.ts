import { useEffect, useState } from 'react';

/** How long the commuter leaves the page alone before the install prompt may open. */
export const IDLE_BEFORE_PROMPT_MS = 3000;

/**
 * What says the commuter is busy: a finger or a key, the wheel, typing, a field's focus, and a
 * touch the browser took over to scroll (its pointer cancelled, its touches and scrolls go on).
 * `blur` (the window left, the app switched) lets go of every finger held.
 */
const INPUT_EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'touchstart',
  'touchmove',
  'scroll',
  'keydown',
  'wheel',
  'input',
  'focusin',
  'focusout',
  'blur',
] as const;

type Listen = Pick<Window, 'addEventListener' | 'removeEventListener'>;

interface IdleWatch {
  /** Where the input is heard: the window, in its capture phase. */
  target: Listen;
  /** Whether a text field has the focus: someone may be reading or about to type. */
  isFieldFocused: () => boolean;
  quietMs?: number;
}

/** A field that takes typing, as the page's place search does. */
function isTextFieldFocused(): boolean {
  const field = document.activeElement;
  return (
    field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement ||
    field instanceof HTMLSelectElement ||
    (field instanceof HTMLElement && field.isContentEditable)
  );
}

/**
 * Runs `onIdle` once the commuter has given no input for `quietMs` (IDLE_BEFORE_PROMPT_MS), with
 * no finger or button held down (a sheet being dragged) and no text field focused (search being
 * typed into). Any input starts the wait again. Once only; returns the cancel.
 */
export function watchIdle(
  onIdle: () => void,
  { target, isFieldFocused, quietMs = IDLE_BEFORE_PROMPT_MS }: IdleWatch,
): () => void {
  const held = new Set<number>();
  let timer = setTimeout(check, quietMs);
  function check() {
    if (held.size > 0 || isFieldFocused()) {
      timer = setTimeout(check, quietMs);
      return;
    }
    stop();
    onIdle();
  }
  const handleInput = (event: Event) => {
    const pointerId =
      'pointerId' in event && typeof event.pointerId === 'number' ? event.pointerId : null;
    if (pointerId !== null && event.type === 'pointerdown') held.add(pointerId);
    if (pointerId !== null && (event.type === 'pointerup' || event.type === 'pointercancel'))
      held.delete(pointerId);
    // A lift the page never heard (released outside it, the app switched) holds it no longer.
    if (event.type === 'blur' && event.target === target) held.clear();
    clearTimeout(timer);
    timer = setTimeout(check, quietMs);
  };
  function stop() {
    clearTimeout(timer);
    for (const type of INPUT_EVENTS) target.removeEventListener(type, handleInput, true);
  }
  for (const type of INPUT_EVENTS) target.addEventListener(type, handleInput, true);
  return stop;
}

/**
 * True once the commuter has left the page alone (watchIdle) since `isWatching` turned true, and
 * from then on while it stays true: what opens on it, the install prompt, is not taken away by
 * the taps that answer it. False again, and the wait starts afresh, once `isWatching` turns false
 * (a card opened).
 */
export function useCommuterIdle(isWatching: boolean): boolean {
  const [isIdle, setIsIdle] = useState(false);
  if (!isWatching && isIdle) setIsIdle(false);
  useEffect(() => {
    if (!isWatching || isIdle) return;
    return watchIdle(() => setIsIdle(true), {
      target: window,
      isFieldFocused: isTextFieldFocused,
    });
  }, [isWatching, isIdle]);
  return isWatching && isIdle;
}
