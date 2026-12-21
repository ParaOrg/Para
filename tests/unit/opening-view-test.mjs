// Where the public map opens (src/features/routes/map/opening-view.ts): at about 1 km on the
// scale bar, on the busiest spot, where the most routes meet (model/busiest-hotspot.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/opening-view-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { busiestHotspot } from '../../src/features/routes/model/busiest-hotspot.ts';
import { OPENING_ZOOM, middleOf } from '../../src/features/routes/map/opening-view.ts';
import { NAMES_FROM } from '../../src/features/routes/map/saved-hotspots-labels.ts';
import { MAP_FILE_SCHEMA, MAP_FILE_URL } from '../../src/features/routes/published/map-file.ts';
import { parseIndex } from '../../src/features/routes/published/parse-index.ts';

/** A hotspot at `lng`; sample data only. */
const hotspot = (id, lng) => ({ id, point: { type: 'Point', coordinates: [lng, 14.6] } });
const link = (hotspotId, directionId) => ({ hotspotId, directionId, sequence: 0 });
/** A route's two directions. */
const route = (routeId) => [
  { id: `${routeId}-out`, routeId },
  { id: `${routeId}-back`, routeId },
];

test('the opening zoom is where the scale bar first reads 500 m: its 100 px cover 1 km', () => {
  assert.ok(Math.abs(OPENING_ZOOM - 12.89) < 0.01, `${OPENING_ZOOM}`);
  assert.ok(OPENING_ZOOM < NAMES_FROM, 'the routes alone at the opening, the hotspots closer in');
});

test('the busiest spot counts routes, each once, not directions', () => {
  const directions = [...route('a'), ...route('b'), ...route('c')];
  const hotspots = [hotspot('both-ways', 121.0), hotspot('two-routes', 121.1)];
  const links = [
    // One route, both its directions: one route.
    link('both-ways', 'a-out'),
    link('both-ways', 'a-back'),
    // Two routes, one direction each: two.
    link('two-routes', 'b-out'),
    link('two-routes', 'c-back'),
  ];
  assert.equal(busiestHotspot(hotspots, links, directions)?.id, 'two-routes');
});

test('among equals, the first in the index; links to no known direction count for nothing', () => {
  const directions = [...route('a'), ...route('b')];
  const hotspots = [hotspot('first', 121.0), hotspot('second', 121.1), hotspot('stale', 121.2)];
  const links = [
    link('second', 'b-out'),
    link('first', 'a-out'),
    link('stale', 'gone-1'),
    link('stale', 'gone-2'),
  ];
  assert.equal(busiestHotspot(hotspots, links, directions)?.id, 'first');
});

test('no hotspot linked to any route: none', () => {
  assert.equal(busiestHotspot([hotspot('lone', 121)], [], route('a')), null);
  assert.equal(busiestHotspot([], [], []), null);
});

test('the published map has a busiest spot, inside Metro Manila', () => {
  const text = readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8');
  const index = parseIndex(JSON.parse(text), MAP_FILE_URL, MAP_FILE_SCHEMA, 'skip');
  const busiest = busiestHotspot(index.hotspots, index.links, index.directions);
  assert.ok(busiest, 'a busiest spot');
  const [lng, lat] = busiest.point.coordinates;
  assert.ok(lng > 120.9 && lng < 121.2 && lat > 14.3 && lat < 14.8, `${lng}, ${lat}`);
});

test('the middle of a box', () => {
  assert.deepEqual(
    middleOf([
      [120.9, 14.4],
      [121.1, 14.8],
    ]),
    [121.0, 14.600000000000001],
  );
});
