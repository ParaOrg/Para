// The published map's reader: which files it takes, which rows it leaves out, and what it refuses
// (docs/published-map-contract.md, "What a reader must do").
import {
  MAP_FILE_TOO_NEW,
  MAP_FILE_SCHEMA,
} from '../../../src/features/routes/published/map-file.ts';
import { readLineFile } from '../../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../../src/features/routes/published/parse-index.ts';
import { passBoxes } from '../../../src/features/routes/model/line-pass.ts';
import { publishedStretches } from '../../../src/features/routes/model/published-pass.ts';

const URL_ = '/data/index.v6.json';

/** What the reader makes of `raw`: the index, without what it passes through unread, or its refusal. */
function readIndex(raw) {
  try {
    const { publishedAt, license, attribution, directions, hotspots, links, skipped } =
      readIndexFile(raw, URL_);
    return { index: { publishedAt, license, attribution, directions, hotspots, links }, skipped };
  } catch (error) {
    return { isRefused: true, isTooNew: error.message === MAP_FILE_TOO_NEW };
  }
}

const withRow = (rows, id, change) =>
  rows.map((row) => (row.id === id ? { ...row, ...change(row) } : row));

/** The made-up map's jeep route alone, small enough to write out in each case, and changes to it. */
function indexCases({ index }) {
  const variants = index.variants.filter((v) => v.route_id === 'jeep');
  const ids = new Set(variants.map((v) => v.id));
  const links = index.links.filter((l) => ids.has(l.route_variant_id));
  const linked = new Set(links.map((l) => l.stop_id));
  const stops = index.stops.filter((s) => s.kind === 'terminal' || linked.has(s.id));
  const file = { ...index, variants, stops, links };
  const jeep = (change) => ({ ...file, variants: withRow(variants, 'jeep-out', change) });
  const gitna = (change) => ({ ...file, stops: withRow(stops, 'gitna-east', change) });
  const { schema: _schema, ...unnumbered } = file;
  const loop = (ends) =>
    jeep(({ route }) => ({ route: { ...route, is_loop: true, signboard: 'Ikot', ...ends } }));
  return [
    ['a file as published', file],
    [
      'fields the reader does not know are ignored',
      { ...jeep(() => ({ colour: 'red' })), weather: 'rain' },
    ],
    [
      'a direction of an unknown mode is left out, with its links',
      jeep(({ route }) => ({ route: { ...route, mode: 'cable_car' } })),
    ],
    ['a hotspot of an unknown kind is left out, with its links', gitna(() => ({ kind: 'pier' }))],
    ['a bound that cannot be read is dropped, its box kept', gitna(() => ({ bound: 'Upward' }))],
    [
      'entrances that cannot be read are dropped, their box kept',
      gitna(() => ({ entry_points: [{ bound: 'Both', at: 'here' }] })),
    ],
    [
      "a station's entrances",
      gitna(() => ({ entry_points: [{ bound: 'Both', at: [121.0331, 14.6002] }] })),
    ],
    [
      'a link that cannot be read is left out',
      { ...file, links: [{ ...links[0], stop_sequence: 'first' }, ...links.slice(1)] },
    ],
    ['a lane side that cannot be read is dropped', jeep(() => ({ lane_side: 7 }))],
    ['a direction not drawn yet', jeep(() => ({ overview: null, metres: null }))],
    ['a loop has no ends', loop({ head_stop_id: null, tail_stop_id: null })],
    ['a loop with ends is left out', loop({})],
    [
      'a route that is no loop and lacks an end is left out',
      jeep(({ route }) => ({ route: { ...route, tail_stop_id: null } })),
    ],
    [
      'no direction left to read refuses the file',
      { ...file, variants: variants.map((v) => ({ ...v, confidence: 'guessed' })) },
    ],
    ['a map with no directions at all is read', { ...file, variants: [], links: [] }],
    ['a newer shape is refused as too new', { ...file, schema: MAP_FILE_SCHEMA + 1 }],
    ['an older shape at this address is refused', { ...file, schema: MAP_FILE_SCHEMA - 1 }],
    ['no shape number is refused', unnumbered],
    ['a file that is not a map is refused', { hello: 'world' }],
  ].map(([name, raw]) => ({
    rule: 'readIndexFile',
    name,
    input: { file: raw },
    expected: readIndex(raw),
  }));
}

function lineOf(file, id) {
  try {
    return { shape: readLineFile(file, id) };
  } catch {
    return { isRefused: true };
  }
}

function lineFileCases({ lines }) {
  const file = lines.find((line) => line.id === 'jeep-out');
  return [
    ['a line file as published', file],
    ["another direction's file is refused", { ...file, id: 'jeep-back' }],
    ['a shape that is no line reads as no line', { ...file, shape: { type: 'Point' } }],
    ['no shape', { ...file, shape: null }],
  ].map(([name, raw]) => ({
    rule: 'readLineFile',
    name,
    input: { file: raw, direction: 'jeep-out' },
    expected: lineOf(raw, 'jeep-out'),
  }));
}

/** Whether a line file's own stretches may be used, against the made-up map's boxes or changed ones. */
function stretchCases({ lines, directions, hotspots }) {
  const file = lines.find((line) => line.id === 'jeep-out');
  const direction = directions.find((v) => v.id === 'jeep-out');
  const { pass: _pass, ...withoutPass } = file;
  const moved = { hotspot: 'palengke', by: [0.0001, 0] };
  const shifted = hotspots.map((h) => {
    if (h.id !== moved.hotspot) return h;
    const ring = h.area.coordinates[0].map(([x, y]) => [x + moved.by[0], y + moved.by[1]]);
    return { ...h, area: { ...h.area, coordinates: [ring] } };
  });
  return [
    ['worked out against these very boxes', file, null, hotspots],
    ['a box moved since', file, moved, shifted],
    ['a file with no stretches', withoutPass, null, hotspots],
    ['a key that is not theirs', { ...file, passKey: 'nope' }, null, hotspots],
  ].map(([name, raw, boxMoved, against]) => {
    const v = { ...direction, shape: readLineFile(raw, direction.id) };
    return {
      rule: 'publishedStretches',
      name,
      input: { map: 'made-up', file: raw, boxMoved },
      expected: { canUse: publishedStretches(v, passBoxes(against)) !== null },
    };
  });
}

export const readerCases = ([, madeUp]) => ({
  about:
    "What the reader makes of a file. An index comes back with the glossary's names, and `skipped` counts the rows left out and their links. `isTooNew` is the one refusal with a message of its own. `publishedStretches` says whether a line file's `pass` may be used against the map's boxes, one of them moved by `boxMoved` degrees where it says so.",
  functions: [
    'src/features/routes/published/parse-index.ts readIndexFile',
    'src/features/routes/published/fetch-line.ts readLineFile',
    'src/features/routes/model/published-pass.ts publishedStretches',
  ],
  cases: [...indexCases(madeUp), ...lineFileCases(madeUp), ...stretchCases(madeUp)],
});
