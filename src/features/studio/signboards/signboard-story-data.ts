import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { BBox, LngLat } from '@/shared/utils/geo';

import type { Signboard } from '../data/signboard-library-read';
import type { City } from '../data/use-cities-query';

/** Sample boards, not real ones: a dark board, a lime word over a gold one. */
export const sampleSvg = (top: string, under: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="98" height="40" viewBox="0 0 98 40"><rect width="98" height="40" fill="#111"/>` +
  `<text x="49" y="21" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="16" fill="#7CFC00">${top}</text>` +
  `<text x="49" y="34" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="9" fill="#FFB400">${under}</text></svg>`;

export const sampleSrc = (top: string, under: string): string =>
  `data:image/svg+xml,${encodeURIComponent(sampleSvg(top, under))}`;

const hotspot = (
  id: string,
  name: string,
  kind: HotspotRow['kind'] = 'hintuan',
  informal: string | null = null,
  at: LngLat = [121.05, 14.7],
): HotspotRow => ({
  id,
  name,
  informal,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt: '2026-10-01T00:00:00+00:00',
});

export const SAMPLE_HOTSPOTS: HotspotRow[] = [
  hotspot('sm', 'SM Fairview', 'terminal'),
  hotspot('bayan', 'Bayan'),
  hotspot('litex', 'Litex'),
  hotspot('philcoa', 'Philcoa'),
  hotspot('quiapo', 'Quiapo', 'terminal', null, [120.98, 14.6]),
  hotspot('tala', 'Tala', 'hintuan', null, [121.05, 14.77]),
  hotspot('cubao-terminal', 'Farmers Cubao', 'terminal', 'Cubao'),
  hotspot('cubao-n', 'Aurora corner EDSA', 'hintuan', 'Cubao'),
  hotspot('cubao-s', 'Gateway', 'hintuan', 'Cubao'),
];

/** Sample outlines, not the cities' own: a box each, side by side. */
const city = (id: string, name: string, [west, south, east, north]: BBox): City => ({
  id,
  name,
  outline: {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    ],
  },
});

export const SAMPLE_CITIES: City[] = [
  city('manila', 'Manila', [120.95, 14.55, 121, 14.65]),
  city('quezon-city', 'Quezon City', [121, 14.6, 121.1, 14.75]),
  city('caloocan', 'Caloocan', [121, 14.75, 121.1, 14.8]),
];

const signboard = (
  id: string,
  name: string,
  words: [string, string],
  hotspotIds: string[],
): Signboard => ({
  id,
  name,
  fileName: `${id}.svg`,
  fileNames: [`${id}.svg`],
  src: sampleSrc(...words),
  fingerprint: id,
  hotspotIds,
  isTakenOut: false,
});

export const SAMPLE_SIGNBOARDS: Signboard[] = [
  signboard('sm-fairview', 'SM Fairview', ['FAIRVIEW', 'SM'], ['sm']),
  signboard('bayan-simbahan', 'Bayan Simbahan', ['BAYAN', 'SIMBAHAN'], ['bayan']),
  signboard('litex-philcoa', 'Litex Philcoa', ['LITEX', 'PHILCOA'], ['litex', 'philcoa']),
  signboard('buendia', 'Buendia Taft NBI PGH Quiapo', ['BUENDIA', 'TAFT NBI PGH'], ['quiapo']),
  signboard('cubao', 'Cubao Ali Mall', ['CUBAO', 'ALI MALL'], ['cubao-n']),
  signboard('tala-malaria', 'Tala Malaria', ['TALA', 'MALARIA'], ['tala']),
  signboard('centris', 'Centris', ['CENTRIS', 'EDSA'], []),
];

const direction = (id: string, name: string, reversed: boolean, files: string[]): DirectionRow => ({
  id,
  routeId: name,
  name: null,
  originTerminal: null,
  destinationTerminal: null,
  shape: {
    type: 'LineString',
    coordinates: reversed
      ? [
          [121.05, 14.8],
          [121.05, 14.7],
        ]
      : [
          [121.05, 14.7],
          [121.05, 14.8],
        ],
  },
  reversed,
  confidence: 'drawn',
  route: {
    id: name,
    signboard: null,
    longName: null,
    mode: 'jeepney',
    routeCode: null,
    shortName: null,
    fareNote: null,
    fareAsOf: null,
    headHotspotId: null,
    tailHotspotId: null,
    via: null,
    name,
  },
  signboards: files,
  updatedAt: '2026-10-01T00:00:00+00:00',
});

/** Two routes: one lists SM Fairview both ways, the other one way. */
export const SAMPLE_DIRECTIONS: DirectionRow[] = [
  direction('1', 'Bayan – SM Fairview', false, ['sm-fairview.svg', 'bayan-simbahan.svg']),
  direction('2', 'Bayan – SM Fairview', true, ['sm-fairview.svg']),
  direction('3', 'Quiapo – SM Fairview', false, ['sm-fairview.svg']),
];
