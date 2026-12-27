import type { StreetLoaders } from './street-files';
import type { AreaLoaders } from './use-areas';
import type { Hotspot } from '../model/hotspots';
import type { Direction, RouteSummary } from '../model/routes';
import type { Area } from '../published/area-file-schema';
import type { LandmarkFileRead } from '../published/fetch-landmarks';
import type { Landmark } from '../published/landmark-file-schema';

/* What the commuter's results stories search: Cubao, as Figma frame 3 has it. */

const ATTRIBUTION = '© OpenStreetMap contributors';

const box = (
  id: string,
  name: string,
  at: [number, number],
  extra: Partial<Hotspot> = {},
): Hotspot => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
  ...extra,
});

export const STORY_HOTSPOTS: Hotspot[] = [
  box('s1', 'Araneta Center–Cubao', [121.0527, 14.6225], { line: 'LRT-2' }),
  box('s2', 'Cubao Station', [121.0512, 14.6195], { line: 'MRT-3' }),
  box('t1', 'Araneta City Bus Port Cubao', [121.0561, 14.6212], { kind: 'terminal' }),
  box('h1', 'Cubao Farmers', [121.0537, 14.619]),
  box(
    'h9',
    'Polytechnic University of the Philippines Sta. Mesa Main Campus Gate 2',
    [121.0107, 14.5983],
  ),
  box('d1', 'Divisoria', [120.9722, 14.6046]),
];

const direction = (routeId: string, name: string, mode: RouteSummary['mode']): Direction => ({
  id: `${routeId}-there`,
  routeId,
  name,
  originTerminal: null,
  destinationTerminal: null,
  shape: {
    type: 'LineString',
    coordinates: [
      [121.0532, 14.6219],
      [120.9722, 14.6046],
    ],
  },
  reversed: false,
  confidence: 'drawn',
  route: {
    id: routeId,
    signboard: null,
    longName: null,
    mode,
    fareNote: null,
    headHotspotId: null,
    tailHotspotId: null,
    via: null,
    name: name.replace('→', '–'),
  },
});

const bothWays = (there: Direction): Direction[] => [
  there,
  { ...there, id: `${there.routeId}-back` },
];

export const STORY_DIRECTIONS: Direction[] = [
  ...bothWays(direction('r1', 'Cubao → Divisoria', 'jeepney')),
  ...bothWays(direction('r2', 'Cubao → Montalban', 'uv_express')),
  ...bothWays(direction('r3', 'Quiapo → Cubao', 'jeepney')),
  ...bothWays(direction('r4', 'Antipolo → Cubao', 'jeepney')),
  direction('r5', 'Marikina → Pasig', 'jeepney'),
];

const landmark = (
  id: string,
  name: string,
  kind: Landmark['kind'],
  point: [number, number],
): Landmark => ({ id, name, kind, point, reach: [point], aliases: [] });

export const STORY_LANDMARKS: LandmarkFileRead = {
  attribution: ATTRIBUTION,
  landmarks: [
    landmark('w1', 'Gateway Mall Cubao', 'mall', [121.0532, 14.6219]),
    landmark('w2', 'Cubao Elementary School', 'school', [121.0497, 14.6182]),
    landmark('w3', 'Cubao Cathedral', 'worship', [121.0476, 14.6215]),
    landmark('w4', 'Ali Mall Cubao', 'mall', [121.0549, 14.6207]),
    landmark('w5', 'Marikina Riverbanks', 'mall', [121.0829, 14.6318]),
    // Seven more at Cubao, eleven in all: a "View all" wider than the other groups'.
    ...['Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'].map((count, at) =>
      landmark(`g${at}`, `Gateway Tower ${count} Cubao`, 'mall', [121.0532, 14.6219]),
    ),
  ],
};

const AREAS: Area[] = [
  {
    id: 'r1',
    name: 'Quezon City',
    kind: 'city',
    bbox: [120.99, 14.58, 121.14, 14.78],
    label: [121.05, 14.65],
  },
  {
    id: 'r2',
    name: 'Cubao',
    kind: 'barangay',
    parent: 'r1',
    bbox: [121.04, 14.61, 121.06, 14.63],
    label: [121.05, 14.62],
  },
];

export const STORY_AREAS: AreaLoaders = {
  index: () => Promise.resolve({ attribution: ATTRIBUTION, areas: AREAS }),
  outline: () => Promise.reject(new Error('No outline in the stories')),
};

/** One street in the file for "au": a major road in Cubao. */
export const STORY_STREETS: StreetLoaders = {
  index: () =>
    Promise.resolve({ schema: 1, license: 'ODbL-1.0', attribution: ATTRIBUTION, keys: ['au'] }),
  file: () =>
    Promise.resolve({
      schema: 1,
      attribution: ATTRIBUTION,
      places: ['Cubao', 'Quezon City'],
      streets: [['w10', 'Aurora Blvd.', 0, 1, 0, 121.03, 14.61, 121.11, 14.63, 121.0566, 14.6218]],
    }),
};
