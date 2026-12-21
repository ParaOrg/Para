import { useCallback, useSyncExternalStore, type RefObject } from 'react';

/** `@float:`'s width in rems, should the page's CSS not give it (--container-float, global.css). */
const FLOAT_REM = 64;

function isFloatingWide(host: HTMLElement | null): boolean {
  if (!host) return false;
  // Read from the CSS, so the field is drawn where the cards float even if the width changes.
  const root = getComputedStyle(document.documentElement);
  const floatRem = parseFloat(root.getPropertyValue('--container-float')) || FLOAT_REM;
  const rem = parseFloat(root.fontSize) || 16;
  return host.clientWidth >= floatRem * rem;
}

/** Calls `onChange` as the element in `host` resizes, until the returned function is called. */
function watchSize(host: RefObject<HTMLElement | null>, onChange: () => void): () => void {
  const el = host.current;
  if (!el) return () => undefined;
  const watch = new ResizeObserver(onChange);
  watch.observe(el);
  return () => watch.disconnect();
}

/**
 * Whether the map in `host` is as wide as `@float:`, where the cards float in the top-left panel
 * rather than slide up from the bottom: the container query the page's CSS answers, read for what
 * only the code decides (where the search field is drawn). Followed as the map resizes; false
 * until the map is drawn.
 */
export function useIsFloating(host: RefObject<HTMLElement | null>): boolean {
  // Stable, as useSyncExternalStore asks: a new one would subscribe again on every render.
  const subscribe = useCallback((onChange: () => void) => watchSize(host, onChange), [host]);
  return useSyncExternalStore(
    subscribe,
    () => isFloatingWide(host.current),
    () => false,
  );
}
