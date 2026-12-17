// The routes a commuter can catch near a point (src/features/routes/model/routes-nearby.ts, with
// where each is boarded, boarding-places.ts) and which point the idle sheet lists from
// (nearby-from.ts): within 400 m, nearest first, each direction at its nearest place to board,
// its own start included and never a box of the place it goes to; the nearest few when nothing is
// that close; the map's mode filter; the walk in words; when the point has moved enough to look
// again; the zoom past which the circle asks to zoom in; and the ring a tilted map draws
// (src/features/routes/map/ground-ellipse.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/routes-nearby-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NEARBY_MAX_PLACES,
  NEARBY_MIN_ZOOM,
  NEARBY_RADIUS_M,
  hasMovedEnough,
  routesNearby,
  walkLabel,
  walkMinutes,
} from '../../src/features/routes/model/routes-nearby.ts';
import { nearbyFrom, nearbyTitle } from '../../src/features/routes/model/nearby-from.ts';
import { groundEllipse } from '../../src/features/routes/map/ground-ellipse.ts';
import { OPENING_ZOOM } from '../../src/features/routes/map/opening-view.ts';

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

/** A direction of a route from `head` to `tail` (turned when `reversed`), drawn unless not. */
const dir = (
  id,
  { head = 'h', tail = 't', reversed = false, drawn = true, loop = false } = {},
) => ({
  id,
  routeId: `r-${id}`,
  name: id,
  reversed,
  confidence: 'drawn',
  shape: drawn
    ? {
        type: 'LineString',
        coordinates: [
          [121.0, 14.6],
          [121.0, 14.61],
        ],
      }
    : null,
  route: {
    signboard: null,
    mode: 'jeepney',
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
const listing = (result) => result.places.map((p) => [p.hotspot.id, ids(p)]);

test('places within 400 m, nearest first, each with the routes boarded there', () => {
  const hotspots = [spot('far', 350), spot('near', 100), spot('end', 600)];
  const links = [...passes('a', ['near', 'far', 'end']), ...passes('b', ['far', 'end'])];
  const directions = [dir('a', { tail: 'end' }), dir('b', { tail: 'end' })];
  const result = routesNearby(AT, hotspots, links, directions);
  assert.equal(result.isWidened, false);
  assert.deepEqual(listing(result), [
    ['near', ['a']],
    ['far', ['b']],
  ]);
  assert.ok(Math.abs(result.places[0].distanceM - 100) < 2);
});

test('a direction is listed once, at its nearest place to board', () => {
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

test("the map's mode filter: only the rides it keeps", () => {
  const hotspots = [spot('h', 30)];
  const bus = { ...dir('bus'), route: { ...dir('bus').route, mode: 'bus' } };
  const keepBus = (v) => v.route.mode === 'bus';
  const result = routesNearby(AT, hotspots, [], [dir('jeep'), bus], keepBus);
  assert.deepEqual(listing(result), [['h', ['bus']]]);
});

test('nothing within 400 m: the nearest three within 2 km instead, widened', () => {
  const hotspots = [500, 700, 900, 1100, 2500].map((m) => spot(`s${m}`, m));
  const directions = hotspots.map((s) => dir(`d-${s.id}`, { head: s.id }));
  const result = routesNearby(AT, hotspots, [], directions);
  assert.equal(result.isWidened, true);
  assert.deepEqual(
    result.places.map((p) => p.hotspot.id),
    ['s500', 's700', 's900'],
  );
});

test('nothing within 2 km: no places', () => {
  const result = routesNearby(AT, [spot('far', 2500)], [], [dir('a', { head: 'far' })]);
  assert.deepEqual(result, { places: [], isWidened: true });
});

test('a busy corner lists its nearest few places only', () => {
  const count = NEARBY_MAX_PLACES + 3;
  const hotspots = Array.from({ length: count }, (_, i) => spot(`s${i}`, 10 + i * 30));
  const directions = hotspots.map((s) => dir(`d-${s.id}`, { head: s.id }));
  const result = routesNearby(AT, hotspots, [], directions);
  assert.equal(result.places.length, NEARBY_MAX_PLACES);
  assert.ok(result.places.every((p) => p.distanceM <= NEARBY_RADIUS_M));
});

test('the walk in minutes at 80 m a minute, and in metres to the nearest 10', () => {
  assert.equal(walkMinutes(0), 1);
  assert.equal(walkMinutes(240), 3);
  assert.equal(walkLabel(223), '3 min walk · 220 m');
  assert.equal(walkLabel(4), '1 min walk · 10 m');
});

test('the routes are looked for again after 50 m, or as location goes on or off', () => {
  assert.equal(hasMovedEnough(AT, north(30)), false);
  assert.equal(hasMovedEnough(AT, north(60)), true);
  assert.equal(hasMovedEnough(null, AT), true);
  assert.equal(hasMovedEnough(AT, null), true);
  assert.equal(hasMovedEnough(null, null), false);
});

test('the circle lists from where the public map opens: no "zoom in" on a first pan', () => {
  assert.ok(NEARBY_MIN_ZOOM <= OPENING_ZOOM, `${NEARBY_MIN_ZOOM} over ${OPENING_ZOOM}`);
});

test('near the commuter while the camera is on them; else where the map was moved to', () => {
  const on = { hasFix: true, isOnCommuter: true, hasMovedMap: true };
  assert.equal(nearbyFrom(on), 'commuter');
  assert.equal(nearbyFrom({ ...on, isOnCommuter: false }), 'circle');
  assert.equal(nearbyFrom({ ...on, isOnCommuter: false, hasMovedMap: false }), 'commuter');
  assert.equal(nearbyFrom({ hasFix: false, isOnCommuter: false, hasMovedMap: true }), 'circle');
  assert.equal(nearbyFrom({ hasFix: false, isOnCommuter: false, hasMovedMap: false }), null);
  assert.equal(nearbyTitle('commuter'), 'Near you');
  assert.equal(nearbyTitle('circle'), 'Around here');
});

test('the ring: round on a flat map, squashed upright on a tilted one, turned with a skew', () => {
  const close = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);
  const flat = groundEllipse([100, 0], [0, -100]);
  close(flat.rx, 100);
  close(flat.ry, 100);
  // Turned 30 degrees, still round.
  const turned = groundEllipse(
    [Math.cos(0.5) * 80, Math.sin(0.5) * 80],
    [Math.sin(0.5) * 80, -Math.cos(0.5) * 80],
  );
  close(turned.rx, 80);
  close(turned.ry, 80);
  // Tilted half over: as wide, half as tall, not turned.
  const tilted = groundEllipse([100, 0], [0, -50]);
  close(tilted.rx, 100);
  close(tilted.ry, 50);
  close(tilted.turnDeg, 0);
  // Squashed along the screen's height then turned a quarter: the long side stands upright.
  const standing = groundEllipse([0, 100], [50, 0]);
  close(standing.rx, 100);
  close(standing.ry, 50);
  close(Math.abs(standing.turnDeg), 90);
});
