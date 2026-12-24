/** Whether Escape has closed the commuter's list, and on what text it last looked. */
export interface ClosingList {
  isClosed: boolean;
  /** The text last seen: a change to it opens the list again. */
  seen: string;
}

/** What a key in the field does: closes the list, opens it again, or is the search's own. */
export type ListKeyOutcome = 'close' | 'open' | 'search';

const LIST_KEYS = ['ArrowDown', 'ArrowUp', 'Enter'];

/** The list as the field's text now is: any change to the text opens it again. */
export function listAfterText(list: ClosingList, query: string): ClosingList {
  if (list.seen === query) return list;
  return { isClosed: false, seen: query };
}

/**
 * A key's outcome: Escape with something typed closes a shown list (the text kept); an arrow or
 * Enter opens a closed one; anything else, a second Escape among them, is the search's.
 */
export function listKeyOutcome(key: string, query: string, isClosed: boolean): ListKeyOutcome {
  if (key === 'Escape' && query.trim() !== '' && !isClosed) return 'close';
  if (isClosed && LIST_KEYS.includes(key)) return 'open';
  return 'search';
}
