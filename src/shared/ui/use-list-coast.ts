import { useEffect, useRef, type RefObject } from 'react';

import { prefersReducedMotion } from '@/shared/utils/motion';

import { speedAtTop, type ListCoast } from './sheet-coast';

/**
 * The list at full height carrying on a coast a finger began, on the coast's own curve,
 * 1 − (1 − t)³, so it leaves at the speed it was given and slows to rest. The browser has no way
 * to start a list's own momentum, so it is drawn frame by frame, and timed from the release, not
 * from the frame it starts on: a late frame leaves no stop between the sheet's glide and it. One
 * that reaches the list's top hands `onTop` the speed it has left. A finger, a mouse or a wheel on
 * the list, or a key, stops it where it is. With less motion asked for, the list
 * is at the coast's end at once.
 */
export function useListCoast(body: RefObject<HTMLDivElement | null>) {
  const frame = useRef<number | null>(null);
  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  const stopRef = useRef(stop);
  useEffect(() => {
    const el = body.current;
    const halt = () => stopRef.current();
    const bound = new AbortController();
    const on = { signal: bound.signal, passive: true };
    for (const type of ['pointerdown', 'touchstart', 'wheel'] as const)
      el?.addEventListener(type, halt, on);
    window.addEventListener('keydown', halt, on);
    return () => {
      bound.abort();
      halt();
    };
  }, [body]);

  const run = (coast: ListCoast, onTop: (speed: number) => void) => {
    stop();
    const from = body.current?.scrollTop ?? 0;
    /** Draws the coast at `t` (0–1) of its time; whether it is over. */
    const draw = (t: number): boolean => {
      const at = from + coast.px * (1 - (1 - t) ** 3);
      body.current?.scrollTo(0, at);
      if (coast.px < 0 && at <= 0) onTop(speedAtTop(coast, from));
      return t >= 1 || (coast.px < 0 && at <= 0);
    };
    if (prefersReducedMotion()) {
      draw(1);
      return;
    }
    let released: number | null = null;
    const step = (now: number) => {
      released ??= now;
      const t = (now - released - coast.afterMs) / coast.ms;
      frame.current = t > 0 && draw(Math.min(1, t)) ? null : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  return { run, stop };
}
