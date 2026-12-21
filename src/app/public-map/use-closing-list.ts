import { useState, type KeyboardEvent } from 'react';

const LIST_KEYS = ['ArrowDown', 'ArrowUp', 'Enter'];

/**
 * Escape in the commuter's field closes the list first, the text kept, and only a second Escape
 * empties the field (Figma 5393:3723). Typing something else, or an arrow, opens the list again.
 * The rest of the keys are the search's own (`searchKeyDown`).
 */
export function useClosingList(
  query: string,
  searchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void,
) {
  // The text Escape closed the list on.
  const [closedOn, setClosedOn] = useState<string | null>(null);
  const isListShown = closedOn !== query;
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query.trim() !== '' && isListShown) {
      event.preventDefault();
      setClosedOn(query);
    } else if (!isListShown && LIST_KEYS.includes(event.key)) {
      event.preventDefault();
      setClosedOn(null);
    } else searchKeyDown(event);
  };
  return { isListShown, keyDown };
}
