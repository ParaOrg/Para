// The routes a commuter can catch near a point (src/features/routes/model/routes-nearby.ts, with
// where each is boarded, boarding-places.ts) and which point the idle sheet offers them near
// (nearby-from.ts): within 400 m only, a place or, for a route that stops anywhere, its line;
// nearest first, each route once, by the direction boarded
// nearest, its own start included and never a box of the place it goes to; every route near; the
// map's mode filter; when the point has moved enough to look again; and which point is listed
// from: the commuter, or the middle of the map in sight once they moved it, at any zoom.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/routes-nearby-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasMovedEnough, routesNearby } from '../../src/features/routes/model/routes-nearby.ts';
import { nearbyFrom } from '../../src/features/routes/model/nearby-from.ts';

const AT = [121.0, 14.6];
/** About this many metres north of AT: a degree of latitude is about 111 km. */
const north = (m) => [121.0, 14.6 + m / 111_195];

/** A hotspot `m` metres north of AT, of `informal`'s place when given: sample data, not the map. */
const spot = (id, m, { kind = 'hintuan', informal = null } = {}) => ({
  id,
  name: id,
  informal,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: north(m) },
  area: null,
  note: null,
  createdAt: '',
});

/** A direction of route `route` from `head` to `tail` (turned when `reversed`), drawn unless not. */
const dir = (
  id,
  {
    route = `r-${id}`,
    head = 'h',
    tail = 't',
    reversed = false,
    drawn = true,
    loop = false,
    mode = 'jeepney',
    line = [
      [121.0, 14.6],
      [121.0, 14.61],
    ],
  } = {},
) => ({
  id,
  routeId: route,
  name: id,
  reversed,
  confidence: 'drawn',
  shape: drawn ? { type: 'LineString', coordinates: line } : null,
  route: {
    signboard: null,
    mode,
    headHotspotId: loop ? null : head,
    tailHotspotId: loop ? null : tail,
    via: null,
    isLoop: loop,
  },
});

/** Links for a direction passing `ids` in that order. */
const passes = (directionId, ids) =>
  ids.map((hotspotId, sequence) => ({ directionId, hotspotId, sequence }));

const ids = (place) => place.directions.map((v) => v.id);
const listing = (places) => places.map((p) => [p.hotspot.id, ids(p)]);

test('places within 400 m, nearest first, each with the routes boarded there', () => {
  const hotspots = [spot('far', 350), spot('near', 100), spot('end', 600)];
  const links = [...passes('a', ['near', 'far', 'end']), ...passes('b', ['far', 'end'])];
  const directions = [dir('a', { tail: 'end' }), dir('b', { tail: 'end' })];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    ['near', ['a']],
    ['far', ['b']],
  ]);
});

test('a direction is offered once, at its nearest place to board', () => {
  const hotspots = [spot('one', 50), spot('two', 200), spot('x', 3000)];
  const links = passes('a', ['two', 'one', 'x']);
  const result = routesNearby(AT, hotspots, links, [dir('a', { tail: 'x' })]);
  assert.deepEqual(listing(result), [['one', ['a']]]);
});

test('never at its destination, nor a direction still a slot; a loop boards anywhere', () => {
  const hotspots = [spot('tail', 50), spot('mid', 150)];
  const links = [
    ...passes('ends', ['mid', 'tail']),
    ...passes('slot', ['tail', 'mid']),
    ...passes('loop', ['mid', 'tail']),
  ];
  const directions = [
    dir('ends', { tail: 'tail' }),
    dir('slot', { tail: 'z', drawn: false }),
    dir('loop', { loop: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    ['tail', ['loop']],
    ['mid', ['ends']],
  ]);
});

test('a route is offered once, by the direction boarded nearest', () => {
  const hotspots = [spot('one', 50), spot('two', 200), spot('x', 3000), spot('y', 3000)];
  const links = [...passes('out', ['two', 'x']), ...passes('back', ['one', 'y'])];
  const directions = [
    dir('out', { route: 'r', tail: 'x' }),
    dir('back', { route: 'r', tail: 'y', reversed: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [['one', ['back']]]);
});

test('both ways boarded at one hintuan: the one the way rule has as its default', () => {
  const hotspots = [spot('both', 50), spot('x', 3000), spot('y', 3000)];
  const links = [...passes('out', ['both', 'x']), ...passes('back', ['both', 'y'])];
  const directions = [
    dir('out', { route: 'r', tail: 'x' }),
    dir('back', { route: 'r', tail: 'y', reversed: true }),
  ];
  // A WayRule says whether a direction is the turned one: here the outbound is.
  const backFirst = (v) => !v.reversed;
  const offered = (way) => listing(routesNearby(AT, hotspots, links, directions, undefined, way));
  assert.deepEqual(offered(backFirst), [['both', ['back']]]);
  assert.deepEqual(offered(undefined), [['both', ['out']]]);
});

test('its last link is boarded when its tail terminal is not linked', () => {
  // S. Palay → PITX: the hintuan rule links hintuans only, so MOA is its last link, not its end.
  const hotspots = [spot('moa', 60), spot('palay', 900), spot('pitx', 5000, { kind: 'terminal' })];
  const links = passes('sp', ['palay', 'moa']);
  const result = routesNearby(AT, hotspots, links, [dir('sp', { head: 'palay', tail: 'pitx' })]);
  assert.deepEqual(listing(result), [['moa', ['sp']]]);
});

test('a line drawn from its far end: boarded where it leaves, not where it goes', () => {
  // Its links run from the destination: the highest sequence is where it starts.
  const hotspots = [spot('from', 50), spot('to', 120)];
  const links = passes('d', ['to', 'from']);
  const result = routesNearby(AT, hotspots, links, [dir('d', { head: 'from', tail: 'to' })]);
  assert.deepEqual(listing(result), [['from', ['d']]]);
});

test('no box of the place it goes to boards it, and the way back reads its ends turned', () => {
  const hotspots = [
    spot('dest-terminal', 3000, { kind: 'terminal', informal: 'Cubao' }),
    spot('dest-hintuan', 40, { informal: 'Cubao' }),
    spot('mid', 300),
  ];
  const links = [...passes('out', ['mid', 'dest-hintuan']), ...passes('back', ['dest-hintuan'])];
  const directions = [
    dir('out', { head: 'o', tail: 'dest-terminal' }),
    dir('back', { head: 'o', tail: 'dest-terminal', reversed: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    ['dest-hintuan', ['back']],
    ['mid', ['out']],
  ]);
});

test('its own start boards it, linked or not: a terminal', () => {
  const hotspots = [spot('terminal', 80, { kind: 'terminal' }), spot('t', 4000)];
  const result = routesNearby(AT, hotspots, [], [dir('a', { head: 'terminal', tail: 't' })]);
  assert.deepEqual(listing(result), [['terminal', ['a']]]);
});

test('a start its line comes nowhere near does not board it', () => {
  // The line starts 3 km further on: it is not drawn from its terminal yet.
  const hotspots = [spot('terminal', 80, { kind: 'terminal' }), spot('t', 4000)];
  const away = dir('a', { head: 'terminal', tail: 't', line: [north(3000), north(4000)] });
  assert.deepEqual(routesNearby(AT, hotspots, [], [away]), []);
});

test("the map's mode filter: only the rides it keeps", () => {
  const hotspots = [spot('h', 30)];
  const bus = { ...dir('bus'), route: { ...dir('bus').route, mode: 'bus' } };
  const keepBus = (v) => v.route.mode === 'bus';
  const result = routesNearby(AT, hotspots, [], [dir('jeep'), bus], keepBus);
  assert.deepEqual(listing(result), [['h', ['bus']]]);
});

test('nothing within 400 m, no place and no line: nothing offered', () => {
  const hotspots = [spot('s500', 500), spot('s900', 900)];
  const line = [north(500), north(1500)];
  const directions = hotspots.map((s) => dir(`d-${s.id}`, { head: s.id, line }));
  assert.deepEqual(routesNearby(AT, hotspots, [], directions), []);
});

/** About this many metres east of AT, at its latitude. */
const east = (m) => [121.0 + m / (111_195 * Math.cos((14.6 * Math.PI) / 180)), 14.6];
/** A line running north–south `m` metres east of AT. */
const lineEast = (m) => [
  [east(m)[0], 14.59],
  [east(m)[0], 14.61],
];

test('a jeepney whose line passes 100 m away is offered, though its nearest place is 600 m off', () => {
  const hotspots = [spot('s600', 600)];
  const jeep = dir('jeep', { head: 's600', line: lineEast(100) });
  assert.deepEqual(listing(routesNearby(AT, hotspots, [], [jeep])), [['s600', ['jeep']]]);
});

test('a route boarded only at its places is not offered by its line', () => {
  const hotspots = [spot('s600', 600)];
  for (const mode of ['p2p', 'lrt', 'mrt', 'ferry', 'busway']) {
    const v = dir(`v-${mode}`, { head: 's600', line: lineEast(100), mode });
    assert.deepEqual(routesNearby(AT, hotspots, [], [v]), [], mode);
  }
});

test('a route offered by its line goes in order of how near its line passes', () => {
  const hotspots = [spot('s50', 50), spot('s300', 300), spot('s600', 600)];
  const line = [north(-900), north(-600)];
  const directions = [
    dir('at50', { head: 's50', line }),
    dir('at300', { head: 's300', line }),
    dir('jeep', { head: 's600', line: lineEast(150) }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, [], directions)), [
    ['s50', ['at50']],
    ['s600', ['jeep']],
    ['s300', ['at300']],
  ]);
});

test('a line passing beyond 400 m, or a mode the map hides, is not offered', () => {
  const hotspots = [spot('s600', 600)];
  const jeep = dir('jeep', { head: 's600', line: lineEast(450) });
  assert.deepEqual(routesNearby(AT, hotspots, [], [jeep]), []);
  const near = dir('near', { head: 's600', line: lineEast(100) });
  assert.deepEqual(
    routesNearby(AT, hotspots, [], [near], () => false),
    [],
  );
});

test('a busy corner offers every route near, each once, nearest first', () => {
  const hotspots = [spot('c', 300), spot('a', 20), spot('b', 150)];
  const directions = [
    ...['a1', 'a2', 'a3'].map((id) => dir(id, { head: 'a' })),
    dir('b1', { head: 'b' }),
    dir('c1', { head: 'c' }),
  ];
  const offered = routesNearby(AT, hotspots, [], directions);
  assert.deepEqual(listing(offered), [
    ['a', ['a1', 'a2', 'a3']],
    ['b', ['b1']],
    ['c', ['c1']],
  ]);
  const spread = routesNearby(
    AT,
    hotspots,
    [],
    [dir('c1', { head: 'c' }), dir('b1', { head: 'b' })],
  );
  assert.deepEqual(listing(spread), [
    ['b', ['b1']],
    ['c', ['c1']],
  ]);
});

test('the routes are looked for again after 50 m, or as location goes on or off', () => {
  assert.equal(hasMovedEnough(AT, north(30)), false);
  assert.equal(hasMovedEnough(AT, north(60)), true);
  assert.equal(hasMovedEnough(null, AT), true);
  assert.equal(hasMovedEnough(AT, null), true);
  assert.equal(hasMovedEnough(null, null), false);
});

test('near the commuter while the camera is on them; else where the map was moved to', () => {
  const on = { hasFix: true, isOnCommuter: true, hasMovedMap: true };
  assert.equal(nearbyFrom(on), 'commuter');
  assert.equal(nearbyFrom({ ...on, isOnCommuter: false }), 'middle');
  assert.equal(nearbyFrom({ ...on, isOnCommuter: false, hasMovedMap: false }), 'commuter');
  assert.equal(nearbyFrom({ hasFix: false, isOnCommuter: false, hasMovedMap: true }), 'middle');
  assert.equal(nearbyFrom({ hasFix: false, isOnCommuter: false, hasMovedMap: false }), null);
});

test('a jeep is offered by the direction that leaves from near, not the one that ends there', () => {
  // A route running between 1 km south and 600 m north, its line passing through AT: one way it
  // ends here, the other starts here.
  const hotspots = [spot('south', -1000), spot('north', 600)];
  const there = dir('there', {
    route: 'r',
    head: 'south',
    tail: 'north',
    line: [north(-1000), AT],
  });
  const back = dir('back', {
    route: 'r',
    head: 'south',
    tail: 'north',
    reversed: true,
    line: [AT, north(-1000)],
  });
  assert.deepEqual(listing(routesNearby(AT, hotspots, [], [there, back])), [['north', ['back']]]);
});
