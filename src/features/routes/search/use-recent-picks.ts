import { useState } from 'react';

import type { CommuterResult } from './commuter-groups';
import {
  listRecentPicks,
  readRecentPicks,
  recentPickOf,
  withRecentPick,
  withoutRecentPick,
  writeRecentPicks,
  type RecentPick,
} from './recent-picks';
import { routeMatchOf } from './route-search';
import type { Hotspot } from '../model/hotspots';
import type { Direction } from '../model/routes';

// Read only inside kept-list's own try: where site data is blocked, the getter throws.
const browserStorage = () => localStorage;

/**
 * The commuter's recent picks on this phone (commuter search, ticket 03), newest first. Read once,
 * as the search is first fetched; each change is written as it is made. A box or a route no longer
 * on the published map is pruned (listRecentPicks), once the map's boxes and routes are in: before,
 * each would look gone. `notice` says the last change to a screen reader.
 */
export function useRecentPicks(hotspots: readonly Hotspot[], directions: readonly Direction[]) {
  const [recents, setRecents] = useState(() => readRecentPicks(browserStorage));
  const [notice, setNotice] = useState('');
  const byId = new Map(hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const listed = listRecentPicks(
    recents,
    (id) => byId.get(id),
    (id) => routeMatchOf(id, directions),
  );
  const isMapIn = hotspots.length > 0 && directions.length > 0;
  const kept = isMapIn ? listed.map(({ recent }) => recent) : recents;

  const change = (next: readonly RecentPick[], said: string) => {
    writeRecentPicks(browserStorage, next);
    setRecents([...next]);
    setNotice(said);
  };

  return {
    listed,
    notice,
    /** A row picked, from the results, a chip's list or Recents: put first. */
    remember: (row: CommuterResult) => change(withRecentPick(kept, recentPickOf(row)), ''),
    forget: ({ key, name }: RecentPick) =>
      change(withoutRecentPick(kept, key), `Removed ${name} from recent searches`),
    clear: () => change([], 'Recent searches cleared'),
  };
}

/** The recent picks as the search reads them (useRecentPicks). */
export type RecentPicks = ReturnType<typeof useRecentPicks>;
