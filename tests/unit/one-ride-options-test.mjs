// The one-ride options for a start and a place (src/features/routes/model/one-ride-options.ts):
// the directions that pass a hintuan near the start and, later along, one near the place.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/one-ride-options-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  ONE_RIDE_REACH_M,
  ONE_RIDE_WIDE_REACH_M,
  oneRideOptions,
} from '../../src/features/routes/model/one-ride-options.ts';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

// Everything lies on one meridian, so a point's distance is its metres north of the origin.
const METRES_PER_DEGREE = haversine([121, 14], [121, 15]);
const at = (northM) => [121, 14 + northM / METRES_PER_DEGREE];

const hotspot = (id, northM) => ({ id, point: { type: 'Point', coordinates: at(northM) } });
const link = (directionId, hotspotId, sequence) => ({ directionId, hotspotId, sequence });
const direction = (id, name, norths, extra = {}) => ({
  id,
  name,
  route: { isLoop: extra.isLoop === true },
  shape: { type: 'LineString', coordinates: norths.map(at) },
});
const idsOf = (result) => result.options.map((option) => option.direction.id);

/** One direction D through hintuans A (0 m), B (1000 m) and C (2000 m), north along its line. */
const line = () => ({
  directions: [direction('D', 'Line', [0, 1000, 2000])],
  hotspots: [hotspot('A', 0), hotspot('B', 1000), hotspot('C', 2000)],
  links: [link('D', 'A', 0), link('D', 'B', 1), link('D', 'C', 2)],
});

test('a direction is an option only when the place is past the start along it, never before', () => {
  const index = line();
  const forward = oneRideOptions(at(50), at(1950), index);
  assert.deepEqual(idsOf(forward), ['D']);
  assert.equal(forward.options[0].boardAt.id, 'A');
  assert.equal(forward.options[0].getOffAt.id, 'C');
  assert.deepEqual(idsOf(oneRideOptions(at(1950), at(50), index)), []);
});

test('each walk is the straight line to its hintuan, and the ride is its length along the line', () => {
  const [option] = oneRideOptions(at(100), at(1900), line()).options;
  assert.ok(Math.abs(option.walkToBoardM - 100) < 1);
  assert.ok(Math.abs(option.walkFromStopM - 100) < 1);
  assert.equal(option.totalWalkM, option.walkToBoardM + option.walkFromStopM);
  assert.ok(Math.abs(option.rideM - 2000) < 5);
});

test('a loop counts its order round its tip: the place may lie before the start in its links', () => {
  const index = {
    directions: [direction('L', 'Ikot', [0, 1000, 2000, 1000, 0], { isLoop: true })],
    hotspots: [hotspot('A', 0), hotspot('B', 1000), hotspot('C', 2000)],
    links: [link('L', 'A', 0), link('L', 'B', 1), link('L', 'C', 2)],
  };
  const round = oneRideOptions(at(1990), at(10), index);
  assert.deepEqual(idsOf(round), ['L']);
  assert.equal(round.options[0].boardAt.id, 'C');
  assert.equal(round.options[0].getOffAt.id, 'A');
  assert.ok(round.options[0].rideM > 0, 'the ride goes on round the loop');
  assert.deepEqual(idsOf(oneRideOptions(at(1990), at(10), line())), []);
});

test('two hintuans of one direction near the start: the pair with the least walk wins, one option', () => {
  const index = {
    directions: [direction('D', 'Line', [0, 300, 2000])],
    hotspots: [hotspot('A', 0), hotspot('B', 300), hotspot('C', 2000)],
    links: [link('D', 'A', 0), link('D', 'B', 1), link('D', 'C', 2)],
  };
  const result = oneRideOptions(at(290), at(2000), index);
  assert.equal(result.options.length, 1);
  assert.equal(result.options[0].boardAt.id, 'B');
});

test('options are ranked by total walk, then ride length, then name', () => {
  const index = {
    directions: [
      direction('far', 'Far', [0, 4000]),
      direction('near', 'Near', [0, 2000]),
      direction('b', 'B route', [0, 2000]),
      direction('a', 'A route', [0, 2000]),
      direction('wide', 'Wide', [100, 2000]),
    ],
    hotspots: [hotspot('s0', 0), hotspot('s1', 100), hotspot('p2', 2000), hotspot('p4', 4000)],
    links: [
      link('far', 's0', 0),
      link('far', 'p4', 1),
      link('near', 's0', 0),
      link('near', 'p2', 1),
      link('b', 's0', 0),
      link('b', 'p2', 1),
      link('a', 's0', 0),
      link('a', 'p2', 1),
      link('wide', 's1', 0),
      link('wide', 'p2', 1),
    ],
  };
  const result = oneRideOptions(at(0), at(2000), index);
  assert.deepEqual(idsOf(result), ['a', 'b', 'near', 'wide']);
  // Same walk, different rides: the shorter ride first.
  index.directions[3] = direction('a', 'A route', [0, 1500, 2000]);
  assert.deepEqual(idsOf(oneRideOptions(at(0), at(2000), index)), ['a', 'b', 'near', 'wide']);
});

test('nothing within reach is no option, and nothing past the wider reach either', () => {
  const none = oneRideOptions(at(-2000), at(4000), line());
  assert.deepEqual(none.options, []);
  assert.equal(none.isWidened, false);
  assert.equal(none.reachM, ONE_RIDE_WIDE_REACH_M);
});

test('with nothing within 600 m the search widens to 1 km once, and says so', () => {
  const index = line();
  // 800 m from A, and 800 m past C.
  const widened = oneRideOptions(at(-800), at(2800), index);
  assert.deepEqual(idsOf(widened), ['D']);
  assert.equal(widened.isWidened, true);
  assert.equal(widened.reachM, ONE_RIDE_WIDE_REACH_M);
  const direct = oneRideOptions(at(-100), at(2100), index);
  assert.equal(direct.isWidened, false);
  assert.equal(direct.reachM, ONE_RIDE_REACH_M);
});

test('a direction with no line drawn, and a link to an unknown hintuan, are left out', () => {
  const index = {
    directions: [{ ...direction('D', 'Line', [0, 2000]), shape: null }],
    hotspots: [hotspot('A', 0)],
    links: [link('D', 'A', 0), link('D', 'gone', 1)],
  };
  assert.deepEqual(oneRideOptions(at(0), at(2000), index).options, []);
});

test('on the published index, options from real places come back in a fraction of a second', () => {
  const index = indexSchema.parse(
    JSON.parse(readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8')),
  );
  const places = index.hotspots.slice(0, 40).map((hotspot) => hotspot.point.coordinates);
  const began = performance.now();
  let found = 0;
  for (let i = 0; i < places.length - 1; i += 1) {
    const result = oneRideOptions(places[i], places[i + 1], index);
    for (const option of result.options) {
      assert.ok(option.rideM >= 0 && Number.isFinite(option.totalWalkM));
    }
    found += result.options.length;
  }
  const each = (performance.now() - began) / (places.length - 1);
  console.log(
    `one-ride options: ${each.toFixed(2)} ms a search over ${index.directions.length} directions, ${found} options in all`,
  );
  assert.ok(each < 50, `${each} ms a search`);
});
