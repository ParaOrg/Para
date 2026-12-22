import { useState } from 'react';

import {
  listRecentPicks,
  readRecentPicks,
  recentPickOf,
  withRecentPick,
  withoutRecentPick,
  writeRecentPicks,
  type RecentPick,
} from './recent-picks';
import type { SearchRow } from './search-rows';
import type { Hotspot } from '../model/hotspots';

// Read only inside kept-list's own try: where site data is blocked, the getter throws.
const browserStorage = () => localStorage;

/**
 * The commuter's recent picks on this phone (commuter search, ticket 03), newest first. Read once,
 * as the search is first fetched; each change is written as it is made. A box no longer on the
 * published map is pruned (listRecentPicks), once the map's boxes are in: before, every box would
 * look gone. `notice` says the last change to a screen reader.
 */
export function useRecentPicks(hotspots: readonly Hotspot[]) {
  const [recents, setRecents] = useState(() => readRecentPicks(browserStorage));
  const [notice, setNotice] = useState('');
  const byId = new Map(hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const listed = listRecentPicks(recents, (id) => byId.get(id));
  const kept = hotspots.length > 0 ? listed.map(({ recent }) => recent) : recents;

  const change = (next: readonly RecentPick[], said: string) => {
    writeRecentPicks(browserStorage, next);
    setRecents([...next]);
    setNotice(said);
  };

  return {
    listed,
    notice,
    /** A row picked, from the results, a chip's list or Recents: put first. */
    remember: (row: SearchRow) => change(withRecentPick(kept, recentPickOf(row)), ''),
    forget: ({ key, name }: RecentPick) =>
      change(withoutRecentPick(kept, key), `Removed ${name} from recent searches`),
    clear: () => change([], 'Recent searches cleared'),
  };
}

/** The recent picks as the search reads them (useRecentPicks). */
export type RecentPicks = ReturnType<typeof useRecentPicks>;
