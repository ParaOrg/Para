import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef } from 'react';

/** An entry point's button on the map. */
export const markId = (id: string): string => `entry-point-mark-${id}`;
/** Its row in the sidebar. */
export const rowId = (id: string): string => `entry-point-row-${id}`;
/** The sidebar's Add entry point. */
export const ADD_ID = 'entry-point-add';
/** The Cancel over the map while one is being placed on a phone. */
export const CANCEL_ID = 'entry-point-cancel';

/** The entry point whose sign or row holds the focus, by its id: each carries `data-entry-point`. */
export function focusedEntryPoint(): string | null {
  const held = document.activeElement?.closest<HTMLElement>('[data-entry-point]');
  return held?.dataset.entryPoint ?? null;
}

/**
 * Where the focus goes once an edit is on the page: what it was on may be gone, or a new one has
 * come. Hands back what asks for it, the elements' ids in order: the first that can take the focus
 * has it, since the map or the sidebar may be covered. With none, the map has it, never the page.
 */
export function useFocusAfter(map: MapLibreMap | null): (ids: readonly string[]) => void {
  const askedRef = useRef<readonly string[]>([]);
  useEffect(() => {
    const ids = askedRef.current;
    askedRef.current = [];
    if (ids.length === 0) return;
    // Once every effect has run: StrictMode takes a new sign off the map and puts it back, and a
    // sign taken off loses the focus.
    queueMicrotask(() => {
      const isGiven = ids.some((id) => {
        const el = document.getElementById(id);
        // The page must not scroll to a sign: the map holds it, and only the map moves the map.
        el?.focus({ preventScroll: id.startsWith(markId('')) });
        return el !== null && document.activeElement === el;
      });
      if (!isGiven) map?.getCanvas().focus({ preventScroll: true });
    });
  });
  return useCallback((ids: readonly string[]) => {
    askedRef.current = ids;
  }, []);
}
