import { useCallback, useState, type RefObject } from 'react';

import { toggled, withAdded } from './selection';

/**
 * Which of the drawing's points are selected, and whose handles show, with every way either
 * changes. The arithmetic is selection.ts; the ref, which the map's handlers read, is passed in,
 * not owned, as useGapResolver's are.
 */
export function useSelection(selectedRef: RefObject<number[]>) {
  /** The points selected, ascending: one tapped or clicked, more with Shift or Ctrl/⌘. */
  const [selected, setSelected] = useState<number[]>([]);
  /** The point whose handles show: the one the mouse pressed, as a pen tool selects it. */
  const [handlesAt, setHandlesAt] = useState<number | null>(null);

  const showHandlesAt = useCallback((i: number | null) => setHandlesAt(i), []);
  /** With Shift or Ctrl/⌘ (`isAdding`), the handles stay only on a point selected alone. */
  const writeSelection = useCallback(
    (next: number[], isAdding = false) => {
      selectedRef.current = next;
      setSelected(next);
      if (isAdding) setHandlesAt((at) => (next.length === 1 && next[0] === at ? at : null));
    },
    [selectedRef],
  );
  /** Point `i` selected alone, or (null) none. */
  const select = useCallback(
    (i: number | null) => writeSelection(i === null ? [] : [i]),
    [writeSelection],
  );
  /** Shift+click or Ctrl/⌘+click: point `i` added to the selection, or taken out. */
  const toggleSelect = useCallback(
    (i: number) => writeSelection(toggled(selectedRef.current, i), true),
    [selectedRef, writeSelection],
  );
  /** A Shift+drag or Ctrl/⌘+drag box: its points added to the selection. */
  const selectAlso = useCallback(
    (indices: readonly number[]) => writeSelection(withAdded(selectedRef.current, indices), true),
    [selectedRef, writeSelection],
  );

  return { selected, handlesAt, showHandlesAt, writeSelection, select, toggleSelect, selectAlso };
}
