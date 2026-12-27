import type { GoHerePage } from './go-here-body';
import { STORY_FROM } from './go-here-story-page';
import { searchableLandmarks } from '../model/landmark-search';
import { RECENT_PICKS_KEY, type RecentPick } from '../search/recent-picks';
import type { StartLocation } from '../search/start-location';
import type { StartSources } from '../search/use-start-search';

/*
 * What the start's search looks through in Go here's stories (from-search.tsx), and its Recents.
 * Sample data, not the map.
 */

const nothing = () => undefined;
/** Location off, and not asked for. */
export const NOT_LOCATED: StartLocation = {
  at: null,
  isFinding: false,
  onTurnOn: nothing,
  onForgo: nothing,
};

/** Areas or streets with none to find. */
const EMPTY = { status: 'ready' as const, ask: nothing, retry: nothing, search: () => [] };

const MALL = {
  id: 'w1',
  name: 'Araneta City Farmers Plaza',
  kind: 'mall' as const,
  point: STORY_FROM,
  reach: [STORY_FROM],
  aliases: [],
};

/** The page's own hintuans and stations, and one mall. */
export function startSourcesOf(index: GoHerePage['index']): StartSources {
  return {
    ...index,
    areas: { ...EMPTY, attribution: '', list: [], ids: new Set() },
    spots: { ...EMPTY, name: 'streets', credit: () => null },
    landmarks: {
      state: {
        status: 'ready',
        landmarks: {
          landmarks: searchableLandmarks([MALL]),
          attribution: '© OpenStreetMap contributors',
        },
      },
      ask: nothing,
      retry: nothing,
    },
  };
}

/** A route, which is no start, the mall, and a hintuan of the stories' rides. */
const RECENTS: RecentPick[] = [
  {
    key: 'route:r-cubao-divisoria',
    name: 'Cubao – Divisoria',
    detail: 'Route · Jeep',
    open: { kind: 'route', routeId: 'r-cubao-divisoria' },
  },
  {
    key: 'landmark:w1',
    name: MALL.name,
    detail: 'Mall',
    open: { kind: 'landmark', id: 'w1', landmarkKind: 'mall', point: STORY_FROM, reach: [] },
  },
  {
    key: 'hotspot:cubao-divisoria-board',
    name: 'Aurora Blvd – Cubao',
    detail: 'Hintuan',
    open: { kind: 'hotspot', hotspotId: 'cubao-divisoria-board' },
  },
];

/** Recents kept in this browser for one story, and taken away after it. */
export function keepRecents() {
  localStorage.setItem(RECENT_PICKS_KEY, JSON.stringify(RECENTS));
  return () => localStorage.removeItem(RECENT_PICKS_KEY);
}
