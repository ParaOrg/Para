/** What a key in the studio search's field does. */
export type SearchKeyAction =
  | { type: 'move'; index: number }
  | { type: 'pick'; index: number }
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'clear' }
  | { type: 'forget'; index: number };

/** What the keys need to know of the search as the key comes. */
export interface SearchKeyState {
  /** The list is showing under the field. */
  isOpen: boolean;
  /** How many rows it lists, its group headings left out. */
  count: number;
  /** The row the arrows are on, or -1. */
  activeIndex: number;
  /** Something is typed. */
  hasText: boolean;
  /** The rows are recent searches, each of which Delete takes off the list. */
  canForget: boolean;
}

/**
 * The combobox's keys (Studio search proposal, Searching): ↑ and ↓ go through the rows, round
 * from the last to the first, and open the list again once closed; ↵ picks the row they are on,
 * or the first result when none is (a recent search needs choosing); Esc closes the list, and a
 * second Esc clears the field (with nothing typed or listed, Esc is not the search's); Delete or
 * Backspace takes the recent search the arrows are on off the list.
 * Null: the key is the field's own (a letter, ← and →), and the search leaves it be.
 */
export function searchKeyAction(key: string, state: SearchKeyState): SearchKeyAction | null {
  const { isOpen, count, activeIndex, hasText, canForget } = state;
  const hasActive = activeIndex >= 0 && activeIndex < count;
  switch (key) {
    case 'ArrowDown':
      if (!isOpen) return { type: 'open' };
      if (count === 0) return null;
      return { type: 'move', index: hasActive ? (activeIndex + 1) % count : 0 };
    case 'ArrowUp':
      if (!isOpen) return { type: 'open' };
      if (count === 0) return null;
      return { type: 'move', index: hasActive && activeIndex > 0 ? activeIndex - 1 : count - 1 };
    case 'Enter':
      if (!isOpen || count === 0) return null;
      if (hasActive) return { type: 'pick', index: activeIndex };
      return hasText ? { type: 'pick', index: 0 } : null;
    case 'Escape':
      // Nothing typed and nothing listed: the key is let through, for whatever is behind the field.
      if (isOpen && (hasText || count > 0)) return { type: 'close' };
      return hasText ? { type: 'clear' } : null;
    case 'Delete':
    case 'Backspace':
      // Only with recent searches listed, so nothing is typed for Backspace to take back.
      return isOpen && canForget && hasActive ? { type: 'forget', index: activeIndex } : null;
    default:
      return null;
  }
}
