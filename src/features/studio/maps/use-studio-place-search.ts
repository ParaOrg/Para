import { useId, useState, type KeyboardEvent } from 'react';

import type { SearchRow } from '@/features/routes/search/search-rows';
import type { LngLat } from '@/shared/utils/geo';

import { optionId } from './option-id';
import { recentSearchOf, type RecentSearch } from './recent-searches';
import type { SearchScope } from './search-groups';
import { searchKeyAction } from './search-keys';
import { isPastedSpot, searchRowFacts } from './search-row-facts';
import { studioSearchAnnouncement } from './studio-search-announcement';
import { useFocusWithin } from './use-focus-within';
import { useRecentSearches } from './use-recent-searches';
import { useStudioSearchResults, type StudioPlaceSearchInputs } from './use-studio-search-results';

/**
 * The studio search's state and keys, drawn by StudioSearchView. A pick keeps its name in the
 * field and closes the list; typing, an arrow or a press on the field opens it again.
 */
export function useStudioPlaceSearch({
  whereNow,
  editorId,
  onPickRow,
  onPickRecent,
  onRestart,
  onClear,
  ...sources
}: StudioPlaceSearchInputs) {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isDismissed, setIsDismissed] = useState(false);
  const focus = useFocusWithin();
  // Where the map was centred at the last keystroke: read in the handler, never during render.
  const [from, setFrom] = useState<LngLat | null>(null);
  const results = useStudioSearchResults(query, scope, from, sources);
  const recent = useRecentSearches(editorId);

  const { recents } = recent;
  const hasText = query.trim() !== '';
  const isOpen = !isDismissed && (hasText || focus.isFocusWithin);
  const isTyping = isOpen && hasText;
  const isRecent = isOpen && !hasText;
  const count = isTyping ? results.rows.length : isRecent ? recents.length : 0;
  const active = activeIndex < count ? activeIndex : -1;
  const isEmpty = isTyping && results.isEmpty;

  const show = (text: string, isShown: boolean) => {
    setQuery(text);
    setActiveIndex(-1);
    setIsDismissed(!isShown);
    // The chips go with the words: the next search starts from every kind.
    if (text.trim() === '') setScope('all');
  };

  const handleQueryChange = (text: string) => {
    show(text, true);
    recent.hush();
    setFrom(text.trim() === '' ? null : whereNow());
    if (text.trim() === '') return;
    onRestart();
    results.ask();
  };

  const clear = (isShown: boolean) => {
    show('', isShown);
    setFrom(null);
    onClear();
  };

  const pickRow = (row: SearchRow) => {
    recent.remember(recentSearchOf(row));
    // Pasted coordinates stay as pasted; any other pick puts its name in the field.
    show(isPastedSpot(row) ? query : searchRowFacts(row).label, false);
    onPickRow(row);
  };

  const pickRecent = (entry: RecentSearch) => {
    recent.remember(entry);
    show(entry.label, false);
    onPickRecent(entry);
  };

  // The field keeps focus (aria-activedescendant), so the browser would not scroll the row in.
  const moveTo = (index: number) => {
    setActiveIndex(index);
    document.getElementById(optionId(listId, index))?.scrollIntoView({ block: 'nearest' });
  };

  /** True when the key picked a row. */
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): boolean => {
    const state = { isOpen, count, activeIndex: active, hasText, canForget: isRecent };
    const action = searchKeyAction(event.key, state);
    if (!action) return false;
    // The field's own key: taken here, so the card behind the field does not act on it too.
    event.preventDefault();
    if (action.type === 'open') setIsDismissed(false);
    else if (action.type === 'move') moveTo(action.index);
    else if (action.type === 'close') show(query, false);
    else if (action.type === 'clear') clear(false);
    else if (action.type === 'forget') recent.forget(recents[action.index]);
    else if (isTyping) pickRow(results.rows[action.index]);
    else pickRecent(recents[action.index]);
    return action.type === 'pick';
  };

  return {
    listId,
    query,
    scope,
    groups: results.groups,
    recents,
    activeIndex: active,
    isTyping,
    isRecent,
    isEmpty,
    isLooking: isTyping && results.isLooking,
    landmarks: results.landmarks,
    announcement: studioSearchAnnouncement({
      query,
      scope,
      isEmpty,
      resultCount: isTyping ? count : 0,
      hasLandmarksFailed: isTyping && results.landmarks.state.status === 'failed',
      notice: recent.notice,
    }),
    handleQueryChange,
    handleKeyDown,
    handleClear: () => clear(true),
    handleFieldClick: () => setIsDismissed(false),
    /** The search over, its words with it: the picked place's ✕. */
    handleDismiss: () => clear(false),
    /** The list closed with the field left as it is, as Esc closes it: the field folded away. */
    handleClose: () => {
      setActiveIndex(-1);
      setIsDismissed(true);
    },
    handleFocus: focus.handleFocus,
    /** Start reading every source not yet read: the field's focus, so they are often in by a letter. */
    ask: results.ask,
    handleBlur: focus.handleBlur,
    handleScopeChange: (next: SearchScope) => {
      setScope(next);
      setActiveIndex(-1);
    },
    pickRow,
    pickRecent,
    forget: recent.forget,
    clearRecents: recent.clear,
  };
}
