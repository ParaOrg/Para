import type { LngLat } from '@/shared/utils/geo';

import type { GoHerePage } from './go-here-body';
import type { Hotspot, HotspotLink } from '../model/hotspots';
import type { PlanEnd } from '../model/nearest-para-places';
import { directionLine, type Direction } from '../model/routes';

/*
 * What Go here's stories share: a commuter in Cubao, UST España in Manila, and the rides between
 * them. Sample data, not the map.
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

interface StoryRide {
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

const JEEP: StoryRide = {
  id: 'cubao-divisoria',
  mode: 'jeepney',
  from: 'Cubao',
  to: 'Divisoria',
  board: 'Aurora Blvd – Cubao',
  getOff: 'España Blvd – UST',
  walks: [180, 90],
  signboard: 'CUBAO – DIVISORIA via España',
};
const LRT: StoryRide = {
  id: 'lrt-2',
  mode: 'lrt',
  from: 'Antipolo',
  to: 'Recto',
  board: 'Araneta Center–Cubao',
  getOff: 'Legarda',
  walks: [260, 480],
  line: 'LRT-2',
};
const BUS: StoryRide = {
  id: 'fairview-quiapo',
  mode: 'bus',
  from: 'Fairview',
  to: 'Quiapo',
  board: 'Quezon Ave',
  getOff: 'Lacson Ave',
  walks: [300, 210],
};
const more = (id: string, to: string, walks: [number, number]): StoryRide => ({
  ...JEEP,
  id,
  to,
  walks,
  signboard: `CUBAO – ${to.toUpperCase()}`,
});

/** Eight ways there: five, and three behind "More ways". */
const EIGHT = [
  JEEP,
  BUS,
  LRT,
  more('cubao-quiapo', 'Quiapo', [400, 350]),
  more('cubao-pier', 'Pier South', [420, 390]),
  more('cubao-lawton', 'Lawton', [450, 420]),
  more('cubao-taft', 'Taft', [500, 440]),
  more('cubao-sta-cruz', 'Santa Cruz', [560, 470]),
];
/** Nothing within 600 m of both ends. */
const FAR = [
  { ...JEEP, walks: [820, 340] satisfies [number, number] },
  { ...LRT, walks: [910, 760] satisfies [number, number] },
];
/** A ride that boards 3 km from the commuter: no way there, and its hintuans the nearest. */
const TOO_FAR = [
  { ...JEEP, walks: [3000, 2100] satisfies [number, number] },
  { ...LRT, walks: [3400, 2600] satisfies [number, number] },
];

const LONG: StoryRide = {
  ...JEEP,
  id: 'long',
  from: 'Parañaque Integrated Terminal Exchange',
  to: 'San Jose del Monte Tungkong Mangga',
  signboard: 'PITX – SAN JOSE DEL MONTE TUNGKONG MANGGA via España, Quezon Avenue and Commonwealth',
};

/** What the page gives Go here, over these rides: their lines read at once. */
function pageOf(rides: readonly StoryRide[]): Omit<GoHerePage, 'onOpenTrip'> {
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
    whereNow: () => ({ at: STORY_FROM, accuracyM: 20 }),
  };
}

export const EIGHT_WAYS = pageOf(EIGHT);
export const FAR_WAYS = pageOf(FAR);
export const NO_WAYS = pageOf(TOO_FAR);
export const LONG_WAY = pageOf([LONG]);
