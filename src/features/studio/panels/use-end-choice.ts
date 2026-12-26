import { useEffect, useRef, useState } from 'react';

import type { EndKind, useSaveEnds } from './use-save-ends';

/**
 * Which end of the route is being chosen in the details' place (EndChooser). Done, the focus goes
 * back to the end's field, which had left the page with the rest.
 */
export function useEndChoice({
  making,
  startSelect,
  endSelect,
}: Pick<ReturnType<typeof useSaveEnds>, 'making' | 'startSelect' | 'endSelect'>) {
  // A new place asked for on the points list is still being made here.
  const [choosing, setChoosing] = useState<EndKind | null>(making);
  const lastChosen = useRef<EndKind | null>(null);
  useEffect(() => {
    if (choosing) lastChosen.current = choosing;
    else if (lastChosen.current) {
      (lastChosen.current === 'start' ? startSelect : endSelect).current?.focus();
      lastChosen.current = null;
    }
  }, [choosing, startSelect, endSelect]);
  return { choosing, choose: setChoosing, stopChoosing: () => setChoosing(null) };
}
