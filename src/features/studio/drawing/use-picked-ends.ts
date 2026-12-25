import { useCallback, useState, type RefObject } from 'react';

/** The boxes an editor picked for the line's two ends, by id; null where nothing is picked. */
export interface PickedEnds {
  start: string | null;
  end: string | null;
}

const NONE: PickedEnds = { start: null, end: null };

/**
 * What is picked by hand of the line's ends: the places it starts and ends at, or that it is an
 * ikot and has none. It belongs to the drawing, not to the form that asks for it: the marks on the
 * map go by it, Reverse changes the places over with the line, and its Undo changes them back.
 * They are kept as the line first ran, and read through whether it is turned round, which is all
 * the history has to hold.
 */
export function usePickedEnds(turnedRef: RefObject<boolean>) {
  const [picked, setPicked] = useState<PickedEnds>(NONE);
  const [isTurned, setTurned] = useState(false);
  /** Whether the editor ticked or unticked the ikot; null while they have not touched it. */
  const [pickedLoop, setPickedLoop] = useState<boolean | null>(null);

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
    setPickedLoop(null);
    setIsTurned(false);
  }, [setIsTurned]);

  const pickedEnds: PickedEnds = isTurned ? { start: picked.end, end: picked.start } : picked;
  return {
    pickedEnds,
    pickEnd,
    pickedLoop,
    pickLoop: setPickedLoop,
    /** Turned round by Reverse since it began, so its end is where its start was. */
    isTurned,
    setIsTurned,
    clearEnds,
  };
}
