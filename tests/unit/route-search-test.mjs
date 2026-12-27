// Commuter search, ticket 04: routes found by their ends, their name and their signboard, one row
// each, in the filter's modes only.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/route-search-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  routeDetail,
  routeMatchOf,
  searchRoutes,
} from '../../src/features/routes/search/route-search.ts';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';

let next = 0;
const hotspot = (name, { informal = null, aliases = [] } = {}) => ({
  id: `h${++next}`,
  name,
  informal,
  aliases,
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121, 14.6] },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
});
const cubao = hotspot('Cubao Terminal', { informal: 'Cubao', aliases: ['Araneta Center'] });
const divisoria = hotspot('Divisoria Market', { informal: 'Divisoria' });
const route = (id, head, tail, { mode = 'jeepney', signboard = null, isLoop = false } = {}) => ({
  id,
  signboard,
  longName: null,
  mode,
  fareNote: null,
  headHotspotId: isLoop ? null : head.id,
  tailHotspotId: isLoop ? null : tail.id,
  ...(isLoop ? { isLoop: true } : {}),
  via: null,
  name: isLoop ? signboard : `${head.informal} – ${tail.informal}`,
});
const LINE = {
  type: 'LineString',
  coordinates: [
    [121, 14.6],
    [121.1, 14.7],
  ],
};
const directionsOf = (r) =>
  (r.isLoop ? [false] : [false, true]).map((reversed) => ({
    id: `${r.id}${reversed ? 'b' : 'a'}`,
    routeId: r.id,
    name: null,
    originTerminal: null,
    destinationTerminal: null,
    shape: LINE,
    reversed,
    confidence: 'drawn',
    route: r,
  }));
const hotspots = [cubao, divisoria];
const NONE = [];
const r1 = route('r1', cubao, divisoria, { signboard: 'Quiapo Via Espana' });
const r2 = route('r2', divisoria, cubao, { mode: 'bus' });
const loop = route('r3', null, null, { signboard: 'UP Ikot', isLoop: true });
const directions = [...directionsOf(r1), ...directionsOf(r2), ...directionsOf(loop)];
const ids = (query, picks = NONE) =>
  searchRoutes(query, directions, hotspots, picks).map((m) => m.routeId);

test('a route is found by either end informal name', () => {
  assert.deepEqual(ids('cubao'), ['r1', 'r2']);
  assert.deepEqual(ids('divisoria'), ['r1', 'r2']);
});

test('a route is found by an alias of an end, and the alias is the matched name', () => {
  const [match] = searchRoutes('araneta', directions, hotspots, NONE);
  assert.equal(match.matchedTerm, 'Araneta Center');
  assert.deepEqual(ids('araneta'), ['r1', 'r2']);
});

test('a route is found by its whole name', () => {
  assert.deepEqual(ids('Cubao – Divisoria'), ['r1']);
});

test('a route is found by its signboard text', () => {
  assert.deepEqual(ids('via espana'), ['r1']);
  assert.deepEqual(ids('ikot'), ['r3']);
});

test('accents and a small typo are ignored', () => {
  assert.deepEqual(ids('ESPAÑA'), ['r1']);
  assert.deepEqual(ids('divisorya'), ['r1', 'r2']);
});

test('a route is one row whatever its directions, and a loop counts one', () => {
  const rows = searchRoutes('cubao', directions, hotspots, NONE);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].directionCount, 2);
  assert.equal(searchRoutes('ikot', directions, hotspots, NONE)[0].directionCount, 1);
});

test('a way round not drawn yet opens no card, so it is not counted', () => {
  const [there, back] = directionsOf(r1);
  const own = [there, { ...back, shape: null }];
  assert.equal(searchRoutes('cubao', own, hotspots, NONE)[0].directionCount, 1);
  assert.equal(routeMatchOf('r1', own).directionCount, 1);
});

test('a route with nothing drawn opens nothing, so it is not listed', () => {
  const own = directionsOf(r1).map((one) => ({ ...one, shape: null }));
  assert.deepEqual(searchRoutes('cubao', own, hotspots, NONE), []);
  assert.equal(routeMatchOf('r1', own), null);
});

test('a mode the filter hides is left out', () => {
  assert.deepEqual(ids('cubao', ['bus']), ['r2']);
  assert.deepEqual(ids('cubao', ['train']), []);
});

test('rows rank by match quality before name', () => {
  // The better match (the signboard starts with the query) has the later name.
  const startsWith = route('r4', cubao, divisoria, { signboard: 'Pasay Loop' });
  startsWith.name = 'Zeta – Yankee';
  const insideWord = route('r5', cubao, divisoria, { signboard: 'Via Pasay' });
  insideWord.name = 'Alpha – Beta';
  const own = [...directionsOf(insideWord), ...directionsOf(startsWith)];
  const rows = searchRoutes('pasay', own, hotspots, NONE);
  assert.deepEqual(
    rows.map((m) => [m.routeId, m.quality]),
    [
      ['r4', 'start'],
      ['r5', 'word'],
    ],
  );
  assert.deepEqual(ids(''), []);
});

test('equal matches rank by name', () => {
  const names = searchRoutes('divisoria', directions, hotspots, NONE).map((m) => m.name);
  assert.deepEqual(
    names,
    [...names].sort((x, y) => x.localeCompare(y)),
  );
});

test('a mode with no vehicle says Route, as the kind words do', () => {
  const tricycle = directionsOf(route('r6', cubao, divisoria, { mode: 'tricycle' }));
  const [row] = searchRoutes('cubao', tricycle, hotspots, NONE);
  assert.equal(routeDetail(row), 'Route · 2 directions');
});

test('a row says its mode and its directions', () => {
  const [row] = searchRoutes('cubao divisoria', directions, hotspots, NONE);
  assert.equal(routeDetail(row), 'Jeep · 2 directions');
  assert.equal(
    routeDetail(searchRoutes('ikot', directions, hotspots, NONE)[0]),
    'Jeep · 1 direction',
  );
});

test('over the published index a query answers within 5 ms', () => {
  const file = indexSchema.parse(
    JSON.parse(readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8')),
  );
  const queries = ['cubao', 'divisoria', 'fairveiw', 'sm north', 'ikot', 'e'];
  const rounds = [0, 1, 2].map(() => {
    const started = performance.now();
    for (const query of queries) searchRoutes(query, file.directions, file.hotspots, NONE);
    return (performance.now() - started) / queries.length;
  });
  const perQueryMs = Math.min(...rounds);
  console.error(
    `searchRoutes over ${file.directions.length} directions: ${perQueryMs.toFixed(2)} ms a query`,
  );
  assert.ok(perQueryMs < 5, `${perQueryMs} ms a query`);
});
