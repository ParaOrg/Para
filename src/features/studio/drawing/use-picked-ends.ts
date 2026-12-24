import { useCallback, useState, type RefObject } from 'react';

/** The boxes an editor picked for the line's two ends, by id; null where nothing is picked. */
export interface PickedEnds {
  start: string | null;
  end: string | null;
}

const NONE: PickedEnds = { start: null, end: null };

/**
 * The places picked by hand for where the line starts and ends. They belong to the drawing, not to
 * the form that asks for them: Reverse changes them over with the line, its Undo changes them
 * back, and the marks on the map are named for them. Kept as the line first ran, and read through
 * whether it is turned round (`isTurned`), which is all the history has to hold.
 */
export function usePickedEnds(turnedRef: RefObject<boolean>) {
  const [picked, setPicked] = useState<PickedEnds>(NONE);
  const [isTurned, setTurned] = useState(false);

  const setIsTurned = useCallback(
    (next: boolean) => {
      turnedRef.current = next;
      setTurned(next);
    },
    [turnedRef],
  );
  const pickEnd = useCallback(
    (end: 'start' | 'end', hotspotId: string) => {
      const isFirstStart = (end === 'start') !== turnedRef.current;
      setPicked((was) =>
        isFirstStart ? { ...was, start: hotspotId } : { ...was, end: hotspotId },
      );
    },
    [turnedRef],
  );
  /** A drawing begun afresh: nothing picked, nothing turned. */
  const clearEnds = useCallback(() => {
    setPicked(NONE);
    setIsTurned(false);
  }, [setIsTurned]);

  const pickedEnds: PickedEnds = isTurned ? { start: picked.end, end: picked.start } : picked;
  return { pickedEnds, isTurned, pickEnd, setIsTurned, clearEnds };
}
