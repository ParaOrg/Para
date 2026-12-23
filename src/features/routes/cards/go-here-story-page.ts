import type { LngLat } from '@/shared/utils/geo';

import type { StartSearch } from './from-search';
import type { GoHerePage } from './go-here-body';
import type { Hotspot, HotspotLink } from '../model/hotspots';
import { searchableLandmarks } from '../model/landmark-search';
import type { PlanEnd } from '../model/nearest-para-places';
import { directionLine, type Direction } from '../model/routes';
import type { StartSources } from '../search/use-start-search';

/*
 * How Go here's stories build a page: where the commuter is, the place, and rides between the two
 * from a few words each (go-here-story-data.ts). Sample data, not the map.
 */

export const STORY_FROM: LngLat = [121.051, 14.62];
export const STORY_PLACE: PlanEnd = { name: 'UST España', at: [120.99, 14.61] };

const M_LAT = 1 / 111_195;

/** A point `northM` metres north and `eastDeg` degrees east of another. */
const beside = ([lng, lat]: LngLat, northM: number, eastDeg = 0): LngLat => [
  lng + eastDeg,
  lat + northM * M_LAT,
];

function hintuan(id: string, name: string, at: LngLat, line: string | null): Hotspot {
  const [lng, lat] = at;
  const d = 0.0001;
  return {
    id,
    name,
    informal: null,
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: at },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [lng - d, lat - d],
          [lng + d, lat - d],
          [lng + d, lat + d],
          [lng - d, lat + d],
          [lng - d, lat - d],
        ],
      ],
    },
    note: null,
    createdAt: '2026-12-01T00:00:00Z',
    line,
  };
}

export interface StoryRide {
  id: string;
  mode: Direction['route']['mode'];
  from: string;
  to: string;
  board: string;
  getOff: string;
  /** The two walks, in metres. */
  walks: [number, number];
  signboard?: string;
  /** The line it runs on: its routeCode, and its stations' line. */
  line?: string;
}

/** A ride's direction with its two hintuans on its line, a walk north of each end. */
function ride({ id, mode, from, to, board, getOff, walks, signboard, line }: StoryRide) {
  const boardAt = beside(STORY_FROM, walks[0]);
  const getOffAt = beside(STORY_PLACE.at, walks[1]);
  const direction: Direction = {
    id,
    routeId: `r-${id}`,
    name: `${from} → ${to}`,
    originTerminal: null,
    destinationTerminal: null,
    shape: {
      type: 'LineString',
      coordinates: [beside(boardAt, 0, 0.01), boardAt, getOffAt, beside(getOffAt, 0, -0.01)],
    },
    reversed: false,
    confidence: 'drawn',
    route: {
      id: `r-${id}`,
      signboard: signboard ?? null,
      longName: null,
      mode,
      fareNote: null,
      headHotspotId: `${id}-head`,
      tailHotspotId: `${id}-tail`,
      via: null,
      name: `${from} – ${to}`,
      routeCode: line ?? null,
    },
  };
  const hotspots = [
    hintuan(`${id}-board`, board, boardAt, line ?? null),
    hintuan(`${id}-off`, getOff, getOffAt, line ?? null),
  ];
  return { direction, hotspots };
}

const nothing = () => undefined;
/** Areas or streets with none to find. */
const EMPTY = { status: 'ready' as const, ask: nothing, retry: nothing, search: () => [] };

/** What a story's start is searched in: the page's own hintuans and stations, and one mall. */
export function startSearchOf(index: GoHerePage['index']): StartSearch {
  const sources: StartSources = {
    ...index,
    areas: { ...EMPTY, attribution: '', list: [], ids: new Set() },
    spots: { ...EMPTY, name: 'streets', credit: () => null },
    landmarks: {
      state: {
        status: 'ready',
        landmarks: {
          landmarks: searchableLandmarks([
            {
              id: 'w1',
              name: 'Araneta City Farmers Plaza',
              kind: 'mall',
              point: STORY_FROM,
              reach: [STORY_FROM],
              aliases: [],
            },
          ]),
          attribution: '© OpenStreetMap contributors',
        },
      },
      ask: nothing,
      retry: nothing,
    },
  };
  const spot = { id: 'place', label: STORY_PLACE.name, detail: '', point: STORY_PLACE.at };
  return { sources, goal: { type: 'spot', match: { spot, distanceM: null } } };
}

/** What the page gives Go here, over these rides: their lines read at once. */
export function pageOf(rides: readonly StoryRide[]): Omit<GoHerePage, 'onOpenWay'> {
  const built = rides.map(ride);
  const directions = built.map(({ direction }) => direction);
  const hotspots = built.flatMap((one) => one.hotspots);
  const links: HotspotLink[] = built.flatMap(({ direction, hotspots: own }) =>
    own.map(({ id }, sequence) => ({ directionId: direction.id, hotspotId: id, sequence })),
  );
  return {
    index: { directions, hotspots, links },
    hotspotsAlong: (directionId) =>
      hotspots.filter(({ id }) =>
        links.some((link) => link.directionId === directionId && link.hotspotId === id),
      ),
    loadLine: (directionId) => {
      const direction = directions.find(({ id }) => id === directionId);
      return Promise.resolve(
        direction ? { type: 'LineString', coordinates: directionLine(direction) } : null,
      );
    },
    isDiscounted: false,
  };
}
