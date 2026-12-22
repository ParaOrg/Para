import { useEffect, useRef, useState } from 'react';

import type { SearchField } from './use-search-field';

/** Where the focus goes once the results are drawn again, and the row the route was picked from. */
interface WantedFocus {
  target: 'field' | 'row';
  rowId: string;
}

/**
 * "‹ Results" from the cards of a route picked in search: a phone's sheet raised again, and the
 * focus on the row the route was picked from, so its keyboard stays down; from the keyboard, and
 * on a wide map, on the field, whose arrows go on from that row. `returns` counts them, for what
 * the field shows with nothing typed.
 */
export function useBackToResults(search: SearchField) {
  const [returns, setReturns] = useState(0);
  const wanted = useRef<WantedFocus | null>(null);
  const { fieldRef, bodyAt, isFloating, raiseAgain } = search;
  // Each render while it is wanted: a phone's first card, and the list in it, come one by one.
  useEffect(() => {
    if (!wanted.current || !bodyAt) return;
    const row = document.getElementById(wanted.current.rowId);
    const target = wanted.current.target === 'field' ? fieldRef.current : row;
    if (!target) return;
    wanted.current = null;
    target.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  });
  return {
    returns,
    goBack: (rowId: string, isFromKeyboard: boolean) => {
      wanted.current = { target: isFloating || isFromKeyboard ? 'field' : 'row', rowId };
      setReturns((count) => count + 1);
      raiseAgain();
    },
  };
}
