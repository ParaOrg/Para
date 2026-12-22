import type { KeyboardEvent } from 'react';

/** What the search, once fetched, says of the list under the field (SearchResultsPart). */
export interface SearchCombo {
  /** The listbox's id while it shows: the field's aria-controls. */
  listId: string | undefined;
  /** The row the arrows are on: the field's aria-activedescendant. */
  activeId: string | undefined;
  /** Something stands in the first card's place: rows, "No place called…", a landmark's routes. */
  hasContent: boolean;
}

/** The search's own handling of the field, once fetched: the field passes its letters and keys on. */
export interface SearchKeys {
  change: (text: string) => void;
  keyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** Nothing under the field. */
export const NO_COMBO: SearchCombo = { listId: undefined, activeId: undefined, hasContent: false };
