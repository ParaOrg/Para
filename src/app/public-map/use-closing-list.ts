import { useState, type KeyboardEvent } from 'react';

import { listAfterText, listKeyOutcome } from './closing-list';

/**
 * Escape in the commuter's field closes the list first, the text kept, and only a second Escape
 * empties the field (Figma 5393:3723). Any change to the text, or an arrow, opens the list again.
 * The rest of the keys are the search's own (`searchKeyDown`).
 */
export function useClosingList(
  query: string,
  searchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void,
) {
  const [list, setList] = useState({ isClosed: false, seen: query });
  // The text changed since the last render: the list opens again (closing-list.ts).
  const current = listAfterText(list, query);
  if (current !== list) setList(current);
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const outcome = listKeyOutcome(event.key, query, current.isClosed);
    if (outcome === 'search') {
      searchKeyDown(event);
      return;
    }
    event.preventDefault();
    setList({ isClosed: outcome === 'close', seen: query });
  };
  return { isListShown: !current.isClosed, keyDown };
}
