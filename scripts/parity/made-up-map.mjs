// A small made-up map for what the kept map has none of: a box with a bound (ADR 0021), a station
// with entrances, the EDSA Carousel, a P2P, a line drawn from its far end, and a lane side. Its links
// and line files are worked out by the rules the studio and the publish use, never by hand.
import { travelEndsOf } from '../../src/features/routes/model/beside-source.ts';
import { passBoxes } from '../../src/features/routes/model/line-pass.ts';
import { hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { MAP_FILE_SCHEMA } from '../../src/features/routes/published/map-file.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import { lineLength } from '../../src/shared/utils/geo.ts';
import { lineFileText } from '../publish/line-file.mjs';

/** A square box of 0.0003° (some 65 m) a side round `at`. */
function box(at, half = 0.0003) {
  const [x, y] = at;
  const corners = [
    [x - half, y - half],
    [x + half, y - half],
    [x + half, y + half],
    [x - half, y + half],
    [x - half, y - half],
  ];
  return { type: 'Polygon', coordinates: [corners.map((p) => p.map((n) => Number(n.toFixed(6))))] };
}

const stop = (id, name, kind, at, more = {}) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: at },
  area: box(at),
  note: null,
  created_at: '2026-12-31T00:00:00+00:00',
  ...more,
});

const station = (id, name, at, more = {}) =>
  stop(id, `EDSA-C ${name} Station`, 'hintuan', at, { informal: name, line: 'EDSA-C', ...more });

const STOPS = [
  stop('kanluran', 'Kanluran Terminal', 'terminal', [121.02, 14.6], { informal: 'Kanluran' }),
  stop('silangan', 'Silangan Terminal', 'terminal', [121.05, 14.6], { informal: 'Silangan' }),
  stop('gitna-east', 'Gitna, eastbound side', 'hintuan', [121.033, 14.6], {
    informal: 'Gitna',
    bound: 'Eastbound',
  }),
  stop('gitna-west', 'Gitna, westbound side', 'hintuan', [121.034, 14.6], {
    informal: 'Gitna',
    bound: 'Westbound',
  }),
  stop('palengke', 'Palengke', 'hintuan', [121.043, 14.6]),
  // On the Carousel's road: a jeep's hintuan, which the Carousel passes without stopping.
  stop('tabi-ng-daan', 'Tabi ng Daan', 'hintuan', [121.06, 14.615]),
  station('monumento', 'Monumento', [121.06, 14.63]),
  station('ortigas', 'Ortigas', [121.06, 14.61], {
    entry_points: [
      { bound: 'Southbound', at: [121.0598, 14.6101] },
      { bound: 'Both', at: [121.0602, 14.6099] },
    ],
  }),
  station('pitx', 'PITX', [121.06, 14.59]),
];

/** A road from one point to another, a vertex every tenth of the way. */
const road = ([x1, y1], [x2, y2]) =>
  Array.from({ length: 11 }, (_, i) =>
    [x1 + ((x2 - x1) * i) / 10, y1 + ((y2 - y1) * i) / 10].map((n) => Number(n.toFixed(6))),
  );

const JEEP = { mode: 'jeepney', head: 'kanluran', tail: 'silangan', name: 'Kanluran – Silangan' };
const CAROUSEL = { mode: 'busway', head: 'monumento', tail: 'pitx', name: 'Monumento – PITX' };
const P2P = { mode: 'p2p', head: 'kanluran', tail: 'pitx', name: 'Kanluran – PITX via Skyway' };

const WEST_TO_EAST = road([121.02, 14.6], [121.05, 14.6]);

/** Each direction: its route, which way round it is, its name and its line, null for one not drawn. */
const DIRECTIONS = [
  ['jeep-out', 'jeep', JEEP, false, 'Kanluran → Silangan', WEST_TO_EAST],
  // The way back, drawn from its far end: its points run west to east, its jeeps east to west.
  ['jeep-back', 'jeep', JEEP, true, 'Silangan → Kanluran', WEST_TO_EAST, { lane_side: -1 }],
  [
    'carousel-out',
    'carousel',
    CAROUSEL,
    false,
    'Monumento → PITX',
    road([121.06, 14.63], [121.06, 14.59]),
  ],
  ['carousel-back', 'carousel', CAROUSEL, true, 'PITX → Monumento', null],
  [
    'p2p-out',
    'p2p',
    { ...P2P, via: 'Skyway' },
    false,
    'Kanluran → PITX',
    road([121.02, 14.6], [121.06, 14.59]),
  ],
];

const lineString = (coordinates) => (coordinates ? { type: 'LineString', coordinates } : null);

function rowOf([id, routeId, route, reversed, name, line, more = {}]) {
  return {
    id,
    route_id: routeId,
    direction_name: name,
    origin_terminal: null,
    destination_terminal: null,
    reversed,
    confidence: 'drawn',
    overview: lineString(line),
    metres: line ? Math.round(lineLength(line) * 100) / 100 : null,
    route: {
      id: routeId,
      signboard: null,
      long_name: null,
      mode: route.mode,
      fare_note: null,
      head_stop_id: route.head,
      tail_stop_id: route.tail,
      via: route.via ?? null,
      name: route.name,
    },
    ...more,
  };
}

/** Its stretches to 9 decimals: a real file's are whole, but these are worked out on whichever machine asks. */
const withRoundedPass = (file) => ({
  ...file,
  pass: file.pass.map((stretch) => stretch.map((p) => p.map((n) => Number(n.toFixed(9))))),
});

const URL_ = '/data/index.v6.json';

/** The made-up map as the publish would write it: `index` as index.v6.json, `lines` the line files. */
export function madeUpMap() {
  const file = {
    schema: MAP_FILE_SCHEMA,
    published_at: '2026-12-31T00:00:00Z',
    license: 'ODbL-1.0',
    attribution: 'Made up for the parity cases.',
    variants: DIRECTIONS.map(rowOf),
    stops: STOPS,
    links: [],
  };
  const unlinked = readIndexFile(file, URL_);
  const links = unlinked.directions.flatMap((v) => linksOf(v, unlinked.hotspots));
  const index = { ...file, links };
  const { directions, hotspots } = readIndexFile(index, URL_);
  const boxes = passBoxes(hotspots);
  const lines = directions
    .filter((v) => v.shape)
    .map((v) => withRoundedPass(JSON.parse(lineFileText(v, boxes, hotspots))));
  return { index, lines };
}

/** A direction's links, as the studio saves them. */
function linksOf(v, hotspots) {
  if (!v.shape) return [];
  const ends = travelEndsOf(v, hotspots);
  return hintuansAlong(v.shape.coordinates, hotspots, v.route, ends).map(({ hotspot, index }) => ({
    route_variant_id: v.id,
    stop_id: hotspot.id,
    stop_sequence: index,
  }));
}
