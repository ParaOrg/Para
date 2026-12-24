import { useLayoutEffect } from 'react';

import { resultId } from '@/features/routes/search/result-id';
import type { BeforeTypingState } from '@/features/routes/search/use-before-typing';
import type { CommuterResultsState } from '@/features/routes/search/use-commuter-results';

import type { SearchCombo, SearchKeys } from './search-combo';
import type { SearchField } from './use-search-field';

/** What the field's combobox points at: the chips' or Recents' rows, or the typed results. */
export function comboOf(
  typing: Pick<BeforeTypingState, 'isShown' | 'shownListId' | 'activeIndex'>,
  results: Pick<CommuterResultsState, 'hasList' | 'listId' | 'activeIndex'>,
  isListUp: boolean,
): SearchCombo {
  const typedListId = isListUp && results.hasList ? results.listId : undefined;
  const listId = typing.isShown ? typing.shownListId : typedListId;
  const activeAt = typing.isShown ? typing.activeIndex : results.activeIndex;
  return {
    listId,
    activeId: listId && activeAt >= 0 ? resultId(listId, activeAt) : undefined,
    hasContent: typing.isShown || isListUp,
  };
}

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
