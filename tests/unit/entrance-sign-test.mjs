// An entrance's sign: its full words (src/features/routes/model/entrance.ts), the one picture the
// map and the cards both draw (src/features/routes/cards/entrance-sign-svg.ts), against the sizes
// and colours of Figma's set, and which show on the public map with each trip open or none
// (src/features/routes/map/entry-point-layer.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/entrance-sign-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entranceSignSvg } from '../../src/features/routes/cards/entrance-sign-svg.ts';
import { entrancesShown } from '../../src/features/routes/map/entry-point-layer.ts';
import { entrancesFromZoom } from '../../src/features/routes/map/entry-point-zoom.ts';
import { STREET_DETAIL_ZOOM } from '../../src/features/routes/map/street-detail-zoom.ts';
import { entranceName } from '../../src/features/routes/model/entrance.ts';

test('an entrance is named by its way in full, both ways, or the ferry', () => {
  assert.equal(entranceName({ line: 'LRT-1', way: 'Northbound' }), 'Northbound entrance');
  assert.equal(entranceName({ line: 'LRT-2', way: 'Westbound' }), 'Westbound entrance');
  assert.equal(entranceName({ line: 'MRT-3', way: 'Both' }), 'Entrance for both ways');
  assert.equal(entranceName({ line: 'PRFS', way: 'Both' }), 'Ferry station entrance');
});

test('each sign is as wide as Figma draws it, in its line’s colour', () => {
  const rows = [
    ['LRT-1', 'Northbound', 46, '#1d7739'],
    ['LRT-1', 'Southbound', 44, '#1d7739'],
    ['LRT-1', 'Both', 45, '#1d7739'],
    ['LRT-2', 'Eastbound', 44, '#4a3a6b'],
    ['LRT-2', 'Westbound', 49, '#4a3a6b'],
    ['LRT-2', 'Both', 45, '#4a3a6b'],
    ['MRT-3', 'Northbound', 48, '#edc319'],
    ['MRT-3', 'Southbound', 46, '#edc319'],
    ['MRT-3', 'Both', 47, '#edc319'],
    ['PRFS', 'Both', 45, '#003399'],
  ];
  for (const [line, way, width, colour] of rows) {
    const svg = entranceSignSvg({ line, way });
    assert.match(svg, new RegExp(`viewBox="0 0 ${width} 24"`), `${line} ${way}`);
    assert.ok(svg.includes(`fill="${colour}"`), `${line} ${way}`);
  }
});

test('a picture for the map is the same drawing at whole pixels', () => {
  const inside = (svg) => svg.slice(svg.indexOf('>') + 1);
  const entrance = { line: 'MRT-3', way: 'Both' };
  const card = entranceSignSvg(entrance);
  for (const height of [40, 48, 56]) {
    const picture = entranceSignSvg(entrance, height);
    assert.match(picture, new RegExp(`width="\\d+" height="${height}"`));
    assert.equal(inside(picture), inside(card));
  }
});

/** A trip as the published index has it, as far as the entrances read it. */
const trip = (mode, name, routeCode = null) => ({ name, route: { mode, routeCode } });
const at = [121.05, 14.62];
const station = (line, ...bounds) => ({
  line,
  entryPoints: bounds.map((bound) => ({ bound, at })),
});
const STATIONS = [
  station('LRT-1', 'Northbound', 'Southbound'),
  station('LRT-2', 'Eastbound', 'Westbound', 'Both'),
  station('MRT-3', 'Northbound', 'Southbound', 'Both'),
  station('PRFS', 'Both'),
  { line: null },
];
const shown = (open, stations = STATIONS) =>
  entrancesShown(stations, open).map(({ entrance }) => `${entrance.line} ${entrance.way}`);

test('with no trip open every station’s entrances show, at street zoom', () => {
  assert.equal(shown(null).length, 9);
  assert.equal(entrancesFromZoom(null), STREET_DETAIL_ZOOM);
});

test('a train’s trip shows its own line’s, for its way and for both, from zoom 15', () => {
  const south = trip('mrt', 'North Avenue → Taft Avenue', 'MRT-3');
  assert.deepEqual(shown(south), ['MRT-3 Southbound', 'MRT-3 Both']);
  assert.equal(entrancesFromZoom(south), 15);
  const west = trip('lrt', 'Antipolo → Recto', 'LRT-2');
  assert.deepEqual(shown(west), ['LRT-2 Westbound', 'LRT-2 Both']);
});

test('the ferry’s trip, or a train’s whose way cannot be read, shows all of its line’s', () => {
  assert.deepEqual(shown(trip('ferry', 'Escolta → Pinagbuhatan')), ['PRFS Both']);
  const unread = trip('lrt', 'Somewhere → Elsewhere', 'LRT-1');
  assert.deepEqual(shown(unread), ['LRT-1 Northbound', 'LRT-1 Southbound']);
});

test('a jeep’s, a bus’s or the Carousel’s trip shows none', () => {
  for (const mode of ['jeepney', 'bus', 'busway']) {
    const road = trip(mode, 'Monumento → PITX');
    assert.deepEqual(shown(road), []);
    assert.equal(entrancesFromZoom(road), null);
  }
});

test('an entry point whose way its line does not run is not drawn', () => {
  const wrong = [
    station('LRT-2', 'Northbound'),
    station('MRT-3', 'Eastbound'),
    station('PRFS', 'Westbound'),
    station(null, 'Both'),
  ];
  assert.deepEqual(shown(null, wrong), []);
});
