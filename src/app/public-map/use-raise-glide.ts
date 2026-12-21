import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * The explore cards gliding as the search's field raises or lowers them, as their other moves do:
 * their top jumps (a new `top`, which CSS cannot ease from `auto`), so they are drawn back where
 * they stood (`--explore-y`, the slide their `transition-[translate] duration-sheet ease-enter`
 * eases) and let go to it. With reduced motion the class drops the ease, and they jump.
 */
export function useRaiseGlide(own: RefObject<HTMLDivElement | null>, isRaised: boolean): void {
  // Where their top stood after the last render: the place a raise or a lowering glides from.
  const lastTop = useRef<number | null>(null);
  const wasRaised = useRef(isRaised);

  useLayoutEffect(() => {
    const cards = own.current;
    if (!cards) return;
    const top = cards.getBoundingClientRect().top;
    const from = lastTop.current;
    lastTop.current = top;
    if (wasRaised.current === isRaised) return;
    wasRaised.current = isRaised;
    if (from === null || Math.abs(from - top) < 1) return;
    // Their slide at the new place, as useExploreSheet just set it (0, or Low's).
    const to = cards.style.getPropertyValue('--explore-y') || '0px';
    // Drawn where they stood, with no ease; then the ease takes them to their new place.
    cards.style.setProperty('transition', 'none');
    cards.style.setProperty('--explore-y', `calc(${to} + ${from - top}px)`);
    cards.getBoundingClientRect(); // Read, so the start is drawn before the ease is put back.
    cards.style.removeProperty('transition');
    cards.style.setProperty('--explore-y', to);
  });
}
