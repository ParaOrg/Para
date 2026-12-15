import { useState } from 'react';

import {
  readRecentSearches,
  withRecentSearch,
  withoutRecentSearch,
  writeRecentSearches,
  type RecentSearch,
} from './recent-searches';
import { ICON_GROUP, type SearchScope } from './search-groups';

const NONE: readonly RecentSearch[] = [];

// Read only inside the module's own try: where site data is blocked, the getter throws.
const browserStorage = () => localStorage;

/** The list as read for one editor: read again when another editor signs in. */
interface ReadList {
  editorId: string | undefined;
  recents: readonly RecentSearch[];
}

const readFor = (editorId: string | undefined): ReadList => ({
  editorId,
  recents: editorId ? readRecentSearches(browserStorage, editorId) : NONE,
});

/**
 * The signed-in editor's recent searches in this browser (Studio search proposal, question 5),
 * newest first. Signed out there are none, and nothing is kept. Each change is written as it is
 * made, so another tab has it when it next reads; `notice` says the last one to a screen reader.
 */
export function useRecentSearches(editorId: string | undefined) {
  const [read, setRead] = useState(() => readFor(editorId));
  const [notice, setNotice] = useState('');
  // Another editor signed in on this page: their own list, read in place of the last one's.
  const current = read.editorId === editorId ? read : readFor(editorId);
  if (current !== read) setRead(current);

  const change = (recents: readonly RecentSearch[], said: string) => {
    if (!editorId) return;
    writeRecentSearches(browserStorage, editorId, recents);
    setRead({ editorId, recents });
    setNotice(said);
  };

  return {
    notice,
    /** The recent searches a chip lets through: under All, every one. */
    inScope: (scope: SearchScope) =>
      current.recents.filter((recent) => scope === 'all' || ICON_GROUP[recent.icon] === scope),
    remember: (picked: RecentSearch) => change(withRecentSearch(current.recents, picked), ''),
    forget: (recent: RecentSearch) =>
      change(
        withoutRecentSearch(current.recents, recent.key),
        `Removed ${recent.label} from recent searches`,
      ),
    clear: () => change(NONE, 'Recent searches cleared'),
    hush: () => setNotice(''),
  };
}
