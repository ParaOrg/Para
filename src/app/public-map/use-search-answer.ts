import { useLayoutEffect } from 'react';

import type { SearchCombo, SearchKeys } from './search-combo';
import type { SearchField } from './use-search-field';

/**
 * The fetched search answering the page's field (useSearchField): its handling of the letters and
 * keys while it is mounted, and what it shows under the field, for the field's combobox and for
 * the sheet or panel that holds the list.
 */
export function useSearchAnswer(search: SearchField, keys: SearchKeys, combo: SearchCombo) {
  const { keysRef, onCombo, query } = search;
  useLayoutEffect(() => {
    const isFirst = keysRef.current === null;
    keysRef.current = keys;
    // Letters typed while this was still on its way: heard now, so what they search is asked for.
    if (isFirst && query.trim() !== '') keys.change(query);
  });
  useLayoutEffect(() => () => void (keysRef.current = null), [keysRef]);
  const { listId, activeId, hasContent } = combo;
  useLayoutEffect(
    () => onCombo({ listId, activeId, hasContent }),
    [onCombo, listId, activeId, hasContent],
  );
}
