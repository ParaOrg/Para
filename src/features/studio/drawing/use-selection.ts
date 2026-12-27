import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';

import { toggled, withAdded } from './selection';

/**
 * What is selected on the drawing: its points, or one of a station's entry points, never both;
 * and the point whose handles show. The refs are what the map's handlers read, written with the
 * state. Every function keeps its identity.
 */
export function useSelection() {
  /** The points selected, ascending: one tapped or clicked, more with Shift or Ctrl/⌘. */
  const [selected, setSelected] = useState<number[]>([]);
  /** The point whose handles show: the one the mouse pressed, as a pen tool selects it. */
  const [handlesAt, setHandlesAt] = useState<number | null>(null);
  /** The entry point selected, by its id. */
  const [entryPoint, setEntryPoint] = useState<string | null>(null);
  /** Several points are picked by a finger: one was held, and a tap adds each of the others. */
  const [isAddingPoints, setIsAddingPoints] = useState(false);
  const isAddingRef = useRef(false);
  const selectedRef: RefObject<number[]> = useRef([]);
  const entryPointRef: RefObject<string | null> = useRef(null);

  const showHandlesAt = useCallback((i: number | null) => setHandlesAt(i), []);

  const writeAdding = useCallback((isAdding: boolean) => {
    isAddingRef.current = isAdding;
    setIsAddingPoints(isAdding);
  }, []);

  /** With Shift or Ctrl/⌘ (`isAdding`), the handles stay only on a point selected alone. */
  const writeSelection = useCallback(
    (next: number[], isAdding = false) => {
      selectedRef.current = next;
      setSelected(next);
      entryPointRef.current = null;
      setEntryPoint(null);
      if (isAdding) setHandlesAt((at) => (next.length === 1 && next[0] === at ? at : null));
      if (!isAdding || next.length === 0) writeAdding(false);
    },
    [writeAdding],
  );
  /** Point `i` selected alone, or (null) nothing. */
  const select = useCallback(
    (i: number | null) => writeSelection(i === null ? [] : [i]),
    [writeSelection],
  );
  /** Shift+click or Ctrl/⌘+click: point `i` added to the selection, or taken out. */
  const toggleSelect = useCallback(
    (i: number) => writeSelection(toggled(selectedRef.current, i), true),
    [writeSelection],
  );
  /** A finger held on point `i`: it is selected, and the taps after it add more. */
  const holdSelect = useCallback(
    (i: number) => {
      writeSelection(withAdded(isAddingRef.current ? selectedRef.current : [], [i]), true);
      writeAdding(true);
    },
    [writeSelection, writeAdding],
  );
  /** A finger's tap on point `i`: it alone, or, after a hold, added or taken out. */
  const tapSelect = useCallback(
    (i: number) => (isAddingRef.current ? toggleSelect(i) : select(i)),
    [toggleSelect, select],
  );
  /** A Shift+drag or Ctrl/⌘+drag box: its points added to the selection. */
  const selectAlso = useCallback(
    (indices: readonly number[]) => writeSelection(withAdded(selectedRef.current, indices), true),
    [writeSelection],
  );
  /** An entry point selected, and every point let go. */
  const selectEntryPoint = useCallback(
    (id: string) => {
      select(null);
      showHandlesAt(null);
      entryPointRef.current = id;
      setEntryPoint(id);
    },
    [select, showHandlesAt],
  );

  const picks = useMemo(
    () => ({ select, toggleSelect, selectAlso, holdSelect, tapSelect }),
    [select, toggleSelect, selectAlso, holdSelect, tapSelect],
  );

  return {
    selected,
    selectedRef,
    handlesAt,
    showHandlesAt,
    writeSelection,
    select,
    /** Every way a press on the map picks points (draw-context.ts). */
    picks,
    isAddingPoints,
    entryPoint,
    entryPointRef,
    selectEntryPoint,
  };
}
