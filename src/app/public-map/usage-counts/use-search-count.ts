import { useEffect, useState } from 'react';

import { isNarrowed, type ModePicks } from '@/features/routes/model/mode-filter';
import type { CommuterResultsState } from '@/features/routes/search/use-commuter-results';

import { createSearchTally } from './search-tally';
import type { SearchField } from '../use-search-field';
import type { SearchPick } from '../use-search-pick';

/** Where a search is counted (usage-counts.ts): handed down, as the page's opening holds it. */
export interface SearchCounter {
  countSearch: (hasFound: boolean) => void;
  onLeave: (run: () => void) => () => void;
}

interface SearchCountInputs {
  search: SearchField;
  results: Pick<CommuterResultsState, 'unmatched'>;
  /** Whether focus is in the field or in what it shows (useSearchFocus). */
  focus: { isIn: boolean };
  /** Whether the list is up, not put away by Escape or a pick (useClosingList). */
  list: { isListShown: boolean };
  searchPick: Pick<SearchPick, 'picked'>;
  modePicks: ModePicks;
}

/**
 * Counts the searches made in the field (createSearchTally). On a wide map the field is open while
 * focus is in it or its list; on a phone, while its sheet is raised or anything typed is listed.
 * Returns what a pick calls.
 */
export function useSearchCount(
  { countSearch, onLeave }: SearchCounter,
  { search, results, focus, list, searchPick, modePicks }: SearchCountInputs,
): () => void {
  const [tally] = useState(() => createSearchTally(countSearch));
  const { isFloating, isHeld, isCardOpen } = search;
  const words = search.query.trim();
  const isPutAway = words !== '' && !list.isListShown;
  const isPhoneOpen = !isCardOpen && (isHeld || words !== '');
  const isOpen = !searchPick.picked && !isPutAway && (isFloating ? focus.isIn : isPhoneOpen);
  const isFiltered = isNarrowed(modePicks);
  const hasNoMatch = words !== '' && results.unmatched === words;
  useEffect(() => {
    if (isOpen) tally.hear({ words, hasNoMatch, isFiltered });
    else tally.end();
  }, [tally, isOpen, words, hasNoMatch, isFiltered]);
  useEffect(() => onLeave(tally.leave), [onLeave, tally]);
  useEffect(() => () => tally.end(), [tally]);
  return tally.pick;
}
