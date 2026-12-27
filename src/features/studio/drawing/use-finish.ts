import { useCallback, useState } from 'react';

interface FinishActions {
  select: (idx: number | null) => void;
  showHandlesAt: (idx: number | null) => void;
  setMovingState: (isMoving: boolean) => void;
}

/**
 * Done beside the form: nothing stays selected, and Move is picked, so that a stray click adds no
 * point. `finishedCount` says how many times it was pressed: each one moves the focus into the
 * form, to what is still to do there.
 */
export function useFinish({ select, showHandlesAt, setMovingState }: FinishActions) {
  const [finishedCount, setFinishedCount] = useState(0);
  const finish = useCallback(() => {
    select(null);
    showHandlesAt(null);
    setMovingState(true);
    setFinishedCount((count) => count + 1);
  }, [select, showHandlesAt, setMovingState]);
  return { finish, finishedCount };
}
