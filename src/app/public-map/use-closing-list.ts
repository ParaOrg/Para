import { useState, type KeyboardEvent } from 'react';

import { listAfterText, listKeyOutcome } from './closing-list';

/**
 * Escape in the commuter's field closes the list first, the text kept, and only a second Escape
 * empties the field (Figma 5393:3723). A pick puts it away too (`close`), its text kept
 * for the way back from its card. Any change to the text, an arrow, or the field pressed (`presses`, a count)
 * opens the list again.
 */
export function useClosingList(query: string, presses: number) {
  const [list, setList] = useState({ isClosed: false, seen: query });
  const [seenPresses, setSeenPresses] = useState(presses);
  // The text changed since the last render: the list opens again (closing-list.ts).
  const current = listAfterText(list, query);
  if (current !== list) setList(current);
  if (presses !== seenPresses) {
    setSeenPresses(presses);
    setList({ isClosed: false, seen: query });
  }
  return {
    isListShown: !current.isClosed,
    close: () => setList({ isClosed: true, seen: query }),
    open: () => setList({ isClosed: false, seen: query }),
    /** The field's key: the list's own, or passed on to the search (`searchKeyDown`). */
    keyDown: (
      event: KeyboardEvent<HTMLInputElement>,
      searchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void,
    ) => {
      const outcome = listKeyOutcome(event.key, query, current.isClosed);
      if (outcome === 'search') {
        searchKeyDown(event);
        return;
      }
      event.preventDefault();
      setList({ isClosed: outcome === 'close', seen: query });
    },
  };
}
