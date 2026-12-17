// The routes a commuter can catch near a point (src/features/routes/model/routes-nearby.ts) and
// which point the idle sheet lists from (nearby-from.ts): within 400 m, nearest first, each route
// at its nearest place to board and never where it ends; the nearest few when nothing is that
// close; the walk in words; when the point has moved enough to look again.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/routes-nearby-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NEARBY_MAX_PLACES,
  NEARBY_RADIUS_M,
  hasMovedEnough,
  routesNearby,
  walkLabel,
  walkMinutes,
} from '../../src/features/routes/model/routes-nearby.ts';
import { nearbyFrom, nearbyTitle } from '../../src/features/routes/model/nearby-from.ts';

const AT = [121.0, 14.6];
/** About this many metres north of AT: a degree of latitude is about 111 km. */
const north = (m) => [121.0, 14.6 + m / 111_195];

/** A hotspot `m` metres north of AT: sample data, not the map. */
const spot = (id, m, kind = 'hintuan') => ({
  id,
  name: id,
  informal: null,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: north(m) },
  area: null,
  note: null,
  createdAt: '',
});

/** A direction, drawn unless `drawn` is false, a loop when `loop`. */
const dir = (id, { drawn = true, loop = false } = {}) => ({
  id,
  routeId: `r-${id}`,
  name: id,
  reversed: false,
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
  route: { signboard: null, headHotspotId: null, tailHotspotId: null, via: null, isLoop: loop },
});

/** Links for a direction passing `ids` in that order. */
const passes = (directionId, ids) =>
  ids.map((hotspotId, sequence) => ({ directionId, hotspotId, sequence }));

const ids = (place) => place.directions.map((v) => v.id);

test('places within 400 m, nearest first, each with the routes boarded there', () => {
  const hotspots = [spot('far', 350), spot('near', 100), spot('end', 600)];
  const links = [...passes('a', ['near', 'far', 'end']), ...passes('b', ['far', 'end'])];
  const result = routesNearby(AT, hotspots, links, [dir('a'), dir('b')]);
  assert.equal(result.isWidened, false);
  assert.deepEqual(
    result.places.map((p) => p.hotspot.id),
    ['near', 'far'],
  );
  assert.deepEqual(result.places.map(ids), [['a'], ['b']]);
  assert.ok(Math.abs(result.places[0].distanceM - 100) < 2);
});

test('a route is listed once, at its nearest place to board', () => {
  const hotspots = [spot('one', 50), spot('two', 200)];
  const links = passes('a', ['two', 'one', 'x']);
  const result = routesNearby(AT, [...hotspots, spot('x', 3000)], links, [dir('a')]);
  assert.deepEqual(
    result.places.map((p) => [p.hotspot.id, ids(p)]),
    [['one', ['a']]],
  );
});

test('never where a route ends, nor a route still a slot; a loop boards anywhere', () => {
  const hotspots = [spot('tail', 50), spot('mid', 150)];
  const links = [
    ...passes('ends', ['mid', 'tail']),
    ...passes('slot', ['tail', 'mid', 'z']),
    ...passes('loop', ['mid', 'tail']),
  ];
  const directions = [dir('ends'), dir('slot', { drawn: false }), dir('loop', { loop: true })];
  const result = routesNearby(AT, hotspots, links, directions);
  assert.deepEqual(
    result.places.map((p) => [p.hotspot.id, ids(p)]),
    [
      ['tail', ['loop']],
      ['mid', ['ends']],
    ],
  );
});

test('nothing within 400 m: the nearest three within 2 km instead, widened', () => {
  const hotspots = [500, 700, 900, 1100, 2500].map((m) => spot(`s${m}`, m));
  const links = hotspots.flatMap((s) => passes(`d-${s.id}`, [s.id, 'end']));
  const directions = hotspots.map((s) => dir(`d-${s.id}`));
  const result = routesNearby(AT, [...hotspots, spot('end', 9000)], links, directions);
  assert.equal(result.isWidened, true);
  assert.deepEqual(
    result.places.map((p) => p.hotspot.id),
    ['s500', 's700', 's900'],
  );
});

test('nothing within 2 km: no places', () => {
  const result = routesNearby(AT, [spot('far', 2500)], passes('a', ['far', 'x']), [dir('a')]);
  assert.deepEqual(result, { places: [], isWidened: true });
});

test('a busy corner lists its nearest few places only', () => {
  const count = NEARBY_MAX_PLACES + 3;
  const hotspots = Array.from({ length: count }, (_, i) => spot(`s${i}`, 10 + i * 30));
  const links = hotspots.flatMap((s) => passes(`d-${s.id}`, [s.id, 'end']));
  const directions = hotspots.map((s) => dir(`d-${s.id}`));
  const result = routesNearby(AT, hotspots, links, directions);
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
