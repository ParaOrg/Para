import { useCallback, useRef, useState, type RefObject } from 'react';

import { toggled, withAdded } from './selection';

/**
 * The points selected on the drawing, and the point whose handles show. `selectedRef` is what
 * the map's handlers read, written with the state. Every function keeps its identity.
 */
export function useSelection() {
  /** The points selected, ascending: one tapped or clicked, more with Shift or Ctrl/⌘. */
  const [selected, setSelected] = useState<number[]>([]);
  /** The point whose handles show: the one the mouse pressed, as a pen tool selects it. */
  const [handlesAt, setHandlesAt] = useState<number | null>(null);
  const selectedRef: RefObject<number[]> = useRef([]);

  const showHandlesAt = useCallback((i: number | null) => setHandlesAt(i), []);

  /** With Shift or Ctrl/⌘ (`isAdding`), the handles stay only on a point selected alone. */
  const writeSelection = useCallback((next: number[], isAdding = false) => {
    selectedRef.current = next;
    setSelected(next);
    if (isAdding) setHandlesAt((at) => (next.length === 1 && next[0] === at ? at : null));
  }, []);
  /** Point `i` selected alone, or (null) none. */
  const select = useCallback(
    (i: number | null) => writeSelection(i === null ? [] : [i]),
    [writeSelection],
  );
  /** Shift+click or Ctrl/⌘+click: point `i` added to the selection, or taken out. */
  const toggleSelect = useCallback(
    (i: number) => writeSelection(toggled(selectedRef.current, i), true),
    [writeSelection],
  );
  /** A Shift+drag or Ctrl/⌘+drag box: its points added to the selection. */
  const selectAlso = useCallback(
    (indices: readonly number[]) => writeSelection(withAdded(selectedRef.current, indices), true),
    [writeSelection],
  );

  return { selected, selectedRef, handlesAt, showHandlesAt, select, toggleSelect, selectAlso };
}
