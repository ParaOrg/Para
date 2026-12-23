import { useCallback, useSyncExternalStore, type RefObject } from 'react';

/** The container widths the page's CSS answers to (global.css), in rem should it not give them. */
const CONTAINER_REM = { wide: 40, float: 64 };
type ContainerWidth = keyof typeof CONTAINER_REM;

function isAtLeast(host: HTMLElement | null, width: ContainerWidth): boolean {
  if (!host) return false;
  // Read from the CSS, so the code turns where the page does even if the width changes.
  const root = getComputedStyle(document.documentElement);
  const widthRem =
    parseFloat(root.getPropertyValue(`--container-${width}`)) || CONTAINER_REM[width];
  const rem = parseFloat(root.fontSize) || 16;
  return host.clientWidth >= widthRem * rem;
}

/** Calls `onChange` as the element in `host` resizes, until the returned function is called. */
function watchSize(host: RefObject<HTMLElement | null>, onChange: () => void): () => void {
  const el = host.current;
  if (!el) return () => undefined;
  const watch = new ResizeObserver(onChange);
  watch.observe(el);
  return () => watch.disconnect();
}

/** Followed as the map resizes; false until the map is drawn. */
function useIsAtLeast(host: RefObject<HTMLElement | null>, width: ContainerWidth): boolean {
  // Stable, as useSyncExternalStore asks: a new one would subscribe again on every render.
  const subscribe = useCallback((onChange: () => void) => watchSize(host, onChange), [host]);
  return useSyncExternalStore(
    subscribe,
    () => isAtLeast(host.current, width),
    () => false,
  );
}

/**
 * Whether the map in `host` is as wide as `@float:`, where the cards float in the top-left panel
 * rather than slide up from the bottom: the container query the page's CSS answers, read for what
 * only the code decides (where the search field is drawn).
 */
export function useIsFloating(host: RefObject<HTMLElement | null>): boolean {
  return useIsAtLeast(host, 'float');
}

/** Whether it is as wide as `@wide:`, where the offline pill is at the top left (tripSheet). */
export function useIsWide(host: RefObject<HTMLElement | null>): boolean {
  return useIsAtLeast(host, 'wide');
}
