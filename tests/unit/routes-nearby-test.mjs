// The routes a commuter can catch near a point (src/features/routes/model/routes-nearby.ts, with
// where each is boarded, boarding-places.ts) and which point the idle sheet offers them near
// (nearby-from.ts): within 400 m only, a place or, for a route that stops anywhere, its line;
// nearest first, each route once with both its ways where both are caught, each from its own place
// and with its own distance and ride, its own start included and never a box of the place it goes
// to; what its card says of them (near-route-words.ts); the map's mode filter; when the point has moved enough to look again; and which point is listed
// from: the commuter, or the middle of the map in sight once they moved it, at any zoom.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/routes-nearby-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearRouteWords } from '../../src/features/routes/cards/near-route-words.ts';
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

/** Each route near as its ways, each by its direction and the place its trip opens from. */
const listing = (routes) => routes.map((r) => r.ways.map((w) => [w.direction.id, w.board.id]));
/** About this many metres east of AT, at its latitude. */
const east = (m) => [121.0 + m / (111_195 * Math.cos((14.6 * Math.PI) / 180)), 14.6];
/** A line running north–south `m` metres east of AT, 1.1 km each way. */
const lineEast = (m) => [
  [east(m)[0], 14.59],
  [east(m)[0], 14.61],
];
/** A bus boarded at its places alone, as p2p is: what the places' rule is tested with. */
const p2p = (id, options) => dir(id, { mode: 'p2p', ...options });

test('routes boarded within 400 m, nearest first, each once at its nearest place', () => {
  const hotspots = [spot('far', 350), spot('near', 100), spot('end', 1100)];
  const links = [...passes('a', ['near', 'far', 'end']), ...passes('b', ['far', 'end'])];
  const directions = [p2p('b', { tail: 'end' }), p2p('a', { tail: 'end' })];
  const near = routesNearby(AT, hotspots, links, directions);
  assert.deepEqual(listing(near), [[['a', 'near']], [['b', 'far']]]);
  assert.deepEqual(
    near.map((r) => Math.round(r.ways[0].distanceM)),
    [100, 350],
  );
});

test('never at its destination, nor a direction still a slot; a loop boards anywhere', () => {
  const hotspots = [spot('tail', 50), spot('mid', 150)];
  const links = [
    ...passes('ends', ['mid', 'tail']),
    ...passes('slot', ['tail', 'mid']),
    ...passes('loop', ['mid', 'tail']),
  ];
  const directions = [
    p2p('ends', { tail: 'tail' }),
    p2p('slot', { tail: 'z', drawn: false }),
    p2p('loop', { loop: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    [['loop', 'tail']],
    [['ends', 'mid']],
  ]);
});

test('both ways on one card, each from its own place, the nearer first', () => {
  const hotspots = [spot('one', 50), spot('two', 200), spot('x', 3000), spot('y', 3000)];
  const links = [...passes('out', ['two', 'x']), ...passes('back', ['one', 'y'])];
  const directions = [
    p2p('out', { route: 'r', tail: 'x' }),
    p2p('back', { route: 'r', tail: 'y', reversed: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    [
      ['back', 'one'],
      ['out', 'two'],
    ],
  ]);
});

test('a way boarded beyond 400 m is left off its card', () => {
  const hotspots = [spot('one', 50), spot('two', 600), spot('x', 3000), spot('y', 3000)];
  const links = [...passes('out', ['two', 'x']), ...passes('back', ['one', 'y'])];
  const directions = [
    p2p('out', { route: 'r', tail: 'x' }),
    p2p('back', { route: 'r', tail: 'y', reversed: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [[['back', 'one']]]);
});

test('both ways as near as each other: the one the way rule has as its default goes first', () => {
  const hotspots = [spot('both', 50), spot('x', 3000), spot('y', 3000)];
  const links = [...passes('out', ['both', 'x']), ...passes('back', ['both', 'y'])];
  const directions = [
    p2p('out', { route: 'r', tail: 'x' }),
    p2p('back', { route: 'r', tail: 'y', reversed: true }),
  ];
  const firstOf = (way) =>
    routesNearby(AT, hotspots, links, directions, undefined, way)[0].ways[0].direction.id;
  // A WayRule says whether a direction is the turned one: here the outbound is.
  assert.equal(
    firstOf((v) => !v.reversed),
    'back',
  );
  assert.equal(firstOf(undefined), 'out');
});

test('its last link is boarded when its tail terminal is not linked', () => {
  // S. Palay → PITX: the hintuan rule links hintuans only, so MOA is its last link, not its end.
  const hotspots = [spot('moa', 60), spot('palay', 900), spot('pitx', 5000, { kind: 'terminal' })];
  const links = passes('sp', ['palay', 'moa']);
  const result = routesNearby(AT, hotspots, links, [p2p('sp', { head: 'palay', tail: 'pitx' })]);
  assert.deepEqual(listing(result), [[['sp', 'moa']]]);
});

test('a line drawn from its far end: boarded where it leaves, not where it goes', () => {
  // Its links run from the destination: the highest sequence is where it starts.
  const hotspots = [spot('from', 50), spot('to', 120)];
  const links = passes('d', ['to', 'from']);
  const result = routesNearby(AT, hotspots, links, [p2p('d', { head: 'from', tail: 'to' })]);
  assert.deepEqual(listing(result), [[['d', 'from']]]);
});

test('no box of the place it goes to boards it, and the way back reads its ends turned', () => {
  const hotspots = [
    spot('dest-terminal', 3000, { kind: 'terminal', informal: 'Cubao' }),
    spot('dest-hintuan', 40, { informal: 'Cubao' }),
    spot('mid', 300),
  ];
  const links = [...passes('out', ['mid', 'dest-hintuan']), ...passes('back', ['dest-hintuan'])];
  const directions = [
    p2p('out', { head: 'o', tail: 'dest-terminal' }),
    p2p('back', { head: 'o', tail: 'dest-terminal', reversed: true }),
  ];
  assert.deepEqual(listing(routesNearby(AT, hotspots, links, directions)), [
    [['back', 'dest-hintuan']],
    [['out', 'mid']],
  ]);
});

test('its own start boards it, linked or not: a terminal', () => {
  const hotspots = [spot('terminal', 80, { kind: 'terminal' }), spot('t', 4000)];
  const result = routesNearby(AT, hotspots, [], [p2p('a', { head: 'terminal', tail: 't' })]);
  assert.deepEqual(listing(result), [[['a', 'terminal']]]);
});

test('a start its line comes nowhere near does not board it', () => {
  // The line starts 3 km further on: it is not drawn from its terminal yet.
  const hotspots = [spot('terminal', 80, { kind: 'terminal' }), spot('t', 4000)];
  const away = dir('a', { head: 'terminal', tail: 't', line: [north(3000), north(4000)] });
  assert.deepEqual(routesNearby(AT, hotspots, [], [away]), []);
});

test("the map's mode filter: only the rides it keeps", () => {
  const hotspots = [spot('h', 30)];
  const directions = [dir('jeep'), dir('bus', { mode: 'bus' })];
  const keepBus = (v) => v.route.mode === 'bus';
  const result = routesNearby(AT, hotspots, [], directions, keepBus);
  assert.deepEqual(listing(result), [[['bus', 'h']]]);
});

test('nothing within 400 m, no place and no line: nothing offered', () => {
  const hotspots = [spot('s500', 500), spot('s900', 900)];
  const line = [north(500), north(1500)];
  const directions = hotspots.map((s) => dir(`d-${s.id}`, { head: s.id, line }));
  assert.deepEqual(routesNearby(AT, hotspots, [], directions), []);
});

test('a jeepney is boarded on the road where its line passes, however far its nearest place', () => {
  const hotspots = [spot('s600', 600)];
  const [near] = routesNearby(
    AT,
    hotspots,
    [],
    [dir('jeep', { head: 's600', line: lineEast(100) })],
  );
  assert.deepEqual(listing([near]), [[['jeep', 's600']]]);
  assert.equal(Math.round(near.ways[0].distanceM), 100);
  assert.equal(near.ways[0].place, null, 'no place 600 m off is named');
});

test('a jeepney flagged down beside its place is said to be boarded there', () => {
  const hotspots = [spot('corner', 60)];
  const jeep = dir('jeep', { head: 'corner', line: lineEast(40) });
  const [near] = routesNearby(AT, hotspots, [], [jeep]);
  assert.equal(Math.round(near.ways[0].distanceM), 40);
  assert.equal(near.ways[0].place?.id, 'corner');
});

test('a route boarded only at its places is not offered by its line', () => {
  const hotspots = [spot('s600', 600)];
  for (const mode of ['p2p', 'lrt', 'mrt', 'ferry', 'busway']) {
    const v = dir(`v-${mode}`, { head: 's600', line: lineEast(100), mode });
    assert.deepEqual(routesNearby(AT, hotspots, [], [v]), [], mode);
  }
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

test('a jeep is offered by the way that leaves from near, not the one that ends there', () => {
  // A route running between 1 km south and here: one way it ends here, the other starts here.
  const hotspots = [spot('south', -1000), spot('mid', -300), spot('here', 20)];
  const ends = { route: 'r', head: 'south', tail: 'here' };
  const there = dir('there', { ...ends, line: [north(-1000), AT] });
  const back = dir('back', { ...ends, reversed: true, line: [AT, north(-1000)] });
  const links = [...passes('there', ['south', 'mid']), ...passes('back', ['here', 'mid'])];
  const offered = (directions) => listing(routesNearby(AT, hotspots, links, directions));
  assert.deepEqual(offered([there, back]), [[['back', 'here']]]);
  // Alone, the way that ends here is still caught, further back.
  assert.deepEqual(offered([there]), [[['there', 'mid']]]);
});

test("a way's ride runs from where it is boarded to its end, on the full line's length", () => {
  const hotspots = [spot('h', 0)];
  const jeep = { ...dir('jeep', { line: lineEast(0) }), metres: 4000 };
  const [near] = routesNearby(AT, hotspots, [], [jeep]);
  // Boarded halfway along a line the index says is 4 km in full.
  assert.ok(Math.abs(near.ways[0].rideM - 2000) < 10, `${near.ways[0].rideM}`);
});

/** A way as routesNearby hands it over, for its words. */
const near = (id, name, metres, place, options) => ({
  direction: { ...dir(id, options), name },
  board: spot(place, 0),
  place: spot(place, 0),
  distanceM: metres,
  rideM: 3000,
});
const words = (...ways) => nearRouteWords({ routeId: 'r', ways }, false);

test('a card says its distance once where both ways are boarded at one spot, else each its own', () => {
  const one = words(near('a', 'X → Y', 51, 'Philcoa'), near('b', 'Y → X', 49, 'Philcoa'));
  assert.equal(one.distance, '50 m from you');
  assert.equal(one.place, 'Philcoa');
  assert.deepEqual(
    one.ways.map((w) => [w.end, w.note, /^₱\d+$/.test(w.distanceAndFare)]),
    [
      ['Y', null, true],
      ['X', null, true],
    ],
  );
  const two = words(near('a', 'X → Y', 50, 'Philcoa'), near('b', 'Y → X', 140, 'Uncle Johns'));
  assert.deepEqual(
    two.ways.map((w) => [w.distanceAndFare.split(' · ')[0], w.note]),
    [
      ['50 m', null],
      ['140 m', 'Board at Uncle Johns'],
    ],
  );
});

test('a card with no fare rule says so once; from the middle it says the middle', () => {
  const bus = { ...near('a', 'X → Y', 50, 'Philcoa', { mode: 'bus' }) };
  assert.equal(words(bus).distance, '50 m from you · No fare yet');
  assert.equal(words(bus).ways[0].distanceAndFare, null);
  const middle = nearRouteWords({ routeId: 'r', ways: [bus] }, true);
  assert.equal(middle.distance, '50 m from the middle · No fare yet');
});

test("a train's card has its station's code and each way's bound; the ferry's is free", () => {
  const train = near('t', 'Recto → Antipolo', 300, 'Araneta Center - Cubao', { mode: 'lrt' });
  train.direction.route.routeCode = 'LRT-2';
  const said = words(train);
  assert.equal(said.stationCode, 'PL08');
  assert.equal(said.ways[0].note, 'Eastbound');
  assert.match(said.ways[0].distanceAndFare, /^₱/);
  const ferry = words(near('f', 'Guadalupe → Escolta', 300, 'Guadalupe', { mode: 'ferry' }));
  assert.equal(ferry.ways[0].distanceAndFare, 'Free');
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
