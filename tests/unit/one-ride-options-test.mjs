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
import { nearestParaPlaces } from '../../src/features/routes/model/nearest-para-places.ts';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

// Everything lies on one meridian, so a point's distance is its metres north of the origin.
const METRES_PER_DEGREE = haversine([121, 14], [121, 15]);
const at = (northM) => [121, 14 + northM / METRES_PER_DEGREE];
const METRES_PER_DEGREE_EAST = haversine([121, 14], [122, 14]);

const box = (id, name, coordinates) => ({
  id,
  name,
  informal: null,
  point: { type: 'Point', coordinates },
});
const hotspot = (id, northM, name = `Hintuan ${id}`) => box(id, name, at(northM));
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

test('a train line and the EDSA Carousel are one ride each, their stations the hintuans', () => {
  const { hotspots } = line();
  const directions = ['lrt', 'busway'].map((mode) => {
    const one = direction(mode, mode, [0, 1000, 2000]);
    return { ...one, route: { ...one.route, mode } };
  });
  const links = directions.flatMap(({ id }) =>
    hotspots.map((station, sequence) => link(id, station.id, sequence)),
  );
  const { options } = oneRideOptions(at(50), at(1950), { directions, hotspots, links });
  assert.deepEqual(
    options.map(({ direction: { id }, boardAt, getOffAt }) => [id, boardAt.id, getOffAt.id]),
    [
      ['busway', 'A', 'C'],
      ['lrt', 'A', 'C'],
    ],
  );
});

test('two boxes of one place are no ride: the direction is offered between two places, or not at all', () => {
  const welcome = [hotspot('W1', 0, 'Welcome'), hotspot('W2', 90, 'Welcome')];
  const index = {
    directions: [direction('D', 'Line', [0, 90, 500])],
    hotspots: [...welcome, hotspot('C', 500)],
    links: [link('D', 'W1', 0), link('D', 'W2', 1), link('D', 'C', 2)],
  };
  // The least walking is from one box of Welcome to the other.
  const [option] = oneRideOptions(at(0), at(90), index).options;
  assert.deepEqual([option.boardAt.id, option.getOffAt.id], ['W1', 'C']);
  const onlyWelcome = { ...index, hotspots: welcome };
  assert.deepEqual(oneRideOptions(at(0), at(90), onlyWelcome).options, []);
});

test('a ride boards and gets off where a direction passes its own start’s or end’s place again partway', () => {
  // As "Philcoa → Novaliches" does Philcoa past Quezon City Hall, and "SM Fairview → Tala" SM
  // Fairview past Mindanao Avenue Station: here Head is passed again, and so is Tail before its end.
  const route = { isLoop: false, headHotspotId: 'H', tailHotspotId: 'T' };
  const index = {
    directions: [
      { ...direction('D', 'Head → Tail', [0, 1000, 2000, 3000, 6000]), route, reversed: false },
    ],
    hotspots: [
      hotspot('H', 0, 'Head'),
      hotspot('T2', 1000, 'Tail'),
      hotspot('M', 2000),
      hotspot('H2', 3000, 'Head'),
      hotspot('T', 6000, 'Tail'),
    ],
    links: ['H', 'T2', 'M', 'H2', 'T'].map((id, sequence) => link('D', id, sequence)),
  };
  const pairs = (from, to) =>
    oneRideOptions(at(from), at(to), index).options.map((o) => [o.boardAt.id, o.getOffAt.id]);
  assert.deepEqual(pairs(2000, 3000), [['M', 'H2']], 'off at the start’s place, passed again');
  assert.deepEqual(pairs(1000, 2000), [['T2', 'M']], 'aboard at the end’s place, passed early');
  assert.deepEqual(pairs(0, 1000), [['H', 'T2']]);
  assert.deepEqual(pairs(3000, 6000), [['H2', 'T']]);
  const [onward] = oneRideOptions(at(2000), at(3000), index).options;
  assert.ok(Math.abs(onward.rideM - 1000) < 5, `${onward.rideM} m`);
});

test('a ride boards where the direction leaves from and gets off where it goes, linked or not', () => {
  // As "Philcoa → Bagong Silang Kanan 5", whose start no link names: its line passes no box there.
  const route = { isLoop: false, headHotspotId: 'H', tailHotspotId: 'T' };
  const index = (reversed) => ({
    directions: [{ ...direction('D', 'Way', [100, 1000, 2900]), route, reversed }],
    hotspots: [hotspot('H', 0), hotspot('M', 1000), hotspot('T', 3000)],
    links: [link('D', 'M', 0)],
  });
  const pairs = (from, to, reversed = false) =>
    oneRideOptions(at(from), at(to), index(reversed)).options.map((o) => [
      o.boardAt.id,
      o.getOffAt.id,
    ]);
  assert.deepEqual(pairs(0, 3000), [['H', 'T']]);
  assert.deepEqual(pairs(3000, 0), [], 'never back along it');
  assert.deepEqual(pairs(3000, 0, true), [['T', 'H']], 'the way back leaves from its tail');
});

test('no ride goes to an end its line stops far short of: the route is not drawn that far yet', () => {
  const route = { isLoop: false, headHotspotId: 'H', tailHotspotId: 'T' };
  const index = {
    directions: [{ ...direction('D', 'Way', [0, 1000]), route, reversed: false }],
    hotspots: [hotspot('H', 0), hotspot('M', 1000), hotspot('T', 5000)],
    links: [link('D', 'M', 0)],
  };
  assert.deepEqual(oneRideOptions(at(0), at(5000), index).options, []);
  assert.equal(oneRideOptions(at(0), at(1000), index).options[0].boardAt.id, 'H');
});

test('a route that starts and ends at one place, not marked a loop, is ridden to and from it, never round', () => {
  const route = { isLoop: false, headHotspotId: 'C1', tailHotspotId: 'C2' };
  const east = (eastM, northM) => [121 + eastM / METRES_PER_DEGREE_EAST, at(northM)[1]];
  const index = {
    directions: [
      {
        ...direction('D', 'Cubao → Cubao', []),
        shape: {
          type: 'LineString',
          coordinates: [at(0), at(3000), east(300, 3000), east(300, 0)],
        },
        route,
        reversed: false,
      },
    ],
    hotspots: [hotspot('C1', 0, 'Cubao'), hotspot('M', 3000), box('C2', 'Cubao', east(300, 0))],
    links: ['C1', 'M', 'C2'].map((id, sequence) => link('D', id, sequence)),
  };
  const pairs = (from, to) =>
    oneRideOptions(from, to, index).options.map((o) => [o.boardAt.id, o.getOffAt.id]);
  assert.deepEqual(pairs(at(0), at(3000)), [['C1', 'M']]);
  assert.deepEqual(pairs(at(3000), east(300, 0)), [['M', 'C2']]);
  assert.deepEqual(pairs(at(0), east(300, 0)), []);
});

test('a way knows the last hintuan it passes before the one to get off at', () => {
  const lastPassed = (index, from, to) =>
    oneRideOptions(at(from), at(to), index).options[0].lastPassed?.id ?? null;
  assert.equal(lastPassed(line(), 0, 2000), 'B');
  assert.equal(lastPassed(line(), 0, 1000), null, 'none on the way');
  const along = (hotspots, extra) => ({
    directions: [direction('D', 'Line', [0, 1000, 2000, 3000], extra)],
    hotspots,
    links: hotspots.map(({ id }, sequence) => link('D', id, sequence)),
  });
  const two = [hotspot('A', 0), hotspot('B', 1000), hotspot('C1', 2300, 'C')];
  assert.equal(
    lastPassed(along([...two, hotspot('C2', 3000, 'C')]), 0, 3000),
    null,
    'after B comes another box of the place got off at, too soon',
  );
  const again = [hotspot('A', 0), hotspot('A2', 1000, 'Hintuan A'), hotspot('C', 3000)];
  assert.equal(lastPassed(along(again), 0, 3000), null, 'the place boarded at, passed again');
  const terminal = { ...hotspot('T', 1000), kind: 'terminal' };
  const byTerminal = [hotspot('A', 0), terminal, hotspot('C', 3000)];
  assert.equal(lastPassed(along(byTerminal), 0, 3000), null, 'a terminal is no hintuan');
  const loop = {
    directions: [direction('L', 'Ikot', [0, 1000, 2000, 1000, 0], { isLoop: true })],
    hotspots: [hotspot('A', 0), hotspot('B', 1000), hotspot('C', 2000), hotspot('E', 1500)],
    links: ['A', 'B', 'C', 'E'].map((id, sequence) => link('L', id, sequence)),
  };
  assert.equal(lastPassed(loop, 2000, 1000), 'A', 'round a loop’s tip');
  loop.hotspots[0] = { ...loop.hotspots[0], kind: 'terminal' };
  assert.equal(lastPassed(loop, 2000, 1000), 'A', 'a terminal on a loop is a stop like any other');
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
  // Same walk, different rides: B's line bends 500 m east on the way, so its ride is longer and it
  // goes after Near, though its name comes first.
  const bent = [at(0), [121 + 500 / METRES_PER_DEGREE_EAST, at(1000)[1]], at(2000)];
  index.directions[2] = {
    ...direction('b', 'B route', []),
    shape: { type: 'LineString', coordinates: bent },
  };
  const bentResult = oneRideOptions(at(0), at(2000), index);
  assert.deepEqual(idsOf(bentResult), ['a', 'near', 'b', 'wide']);
  assert.ok(bentResult.options[2].rideM > bentResult.options[1].rideM + 200);
});

test('a line drawn from its far end is ridden from its head, the way the route runs', () => {
  // Route A → C, drawn from C, its links in the drawn order.
  const index = {
    directions: [
      {
        ...direction('E', 'A → C', [2000, 1000, 0]),
        route: { isLoop: false, headHotspotId: 'A', tailHotspotId: 'C' },
        reversed: false,
      },
    ],
    hotspots: [hotspot('A', 0), hotspot('B', 1000), hotspot('C', 2000)],
    links: [link('E', 'C', 0), link('E', 'B', 1), link('E', 'A', 2)],
  };
  const forward = oneRideOptions(at(50), at(1950), index);
  assert.deepEqual(idsOf(forward), ['E']);
  assert.equal(forward.options[0].boardAt.id, 'A');
  assert.equal(forward.options[0].getOffAt.id, 'C');
  assert.ok(Math.abs(forward.options[0].rideM - 2000) < 5, `${forward.options[0].rideM} m`);
  assert.deepEqual(idsOf(oneRideOptions(at(1950), at(50), index)), []);
});

test('a closed line drawn from where the ride ends is turned round too', () => {
  // Route H → T round a lasso: drawn T, E, H, W, T, so the ride runs T, W, H, E, T.
  const east = (eastM, northM) => [121 + eastM / METRES_PER_DEGREE_EAST, at(northM)[1]];
  const place = (id, eastM, northM) => box(id, `Hintuan ${id}`, east(eastM, northM));
  const index = {
    directions: [
      {
        ...direction('D', 'H → T', []),
        shape: {
          type: 'LineString',
          coordinates: [east(0, 0), east(1500, 500), east(0, 1500), east(-1500, 500), east(0, 0)],
        },
        route: { isLoop: false, headHotspotId: 'H', tailHotspotId: 'T' },
        reversed: false,
      },
    ],
    hotspots: [
      place('H', 0, 1500),
      place('T', 0, 0),
      place('E', 1500, 500),
      place('W', -1500, 500),
    ],
    links: [link('D', 'E', 0), link('D', 'H', 1), link('D', 'W', 2)],
  };
  assert.deepEqual(idsOf(oneRideOptions(east(1500, 500), east(-1500, 500), index)), []);
  const [option] = oneRideOptions(east(-1500, 500), east(1500, 500), index).options;
  assert.equal(option.boardAt.id, 'W');
  assert.equal(option.getOffAt.id, 'E');
});

test('links that share a sequence are ordered by where the line passes them', () => {
  const index = {
    directions: [direction('D', 'Line', [0, 2000])],
    hotspots: [hotspot('A', 0), hotspot('B', 1500), hotspot('C', 500)],
    // B and C share a sequence: C, 500 m along, comes first.
    links: [link('D', 'A', 0), link('D', 'B', 1), link('D', 'C', 1)],
  };
  const [option] = oneRideOptions(at(500), at(1500), index).options;
  assert.equal(option.boardAt.id, 'C');
  assert.equal(option.getOffAt.id, 'B');
});

test('a ride is measured onward from where it boards, never back, on a road run both ways', () => {
  // North 2 km, then back south 40 m east. B is on the way back, 1 km up, but nearer the way out.
  const east = (eastM, northM) => [121 + eastM / METRES_PER_DEGREE_EAST, at(northM)[1]];
  const index = {
    directions: [
      {
        ...direction('O', 'Out and back', []),
        shape: { type: 'LineString', coordinates: [at(0), at(2000), east(40, 2000), east(40, 0)] },
      },
    ],
    hotspots: [hotspot('A', 1500), box('B', 'Hintuan B', east(15, 1000))],
    links: [link('O', 'A', 0), link('O', 'B', 1)],
  };
  const [option] = oneRideOptions(at(1500), east(15, 1000), index).options;
  assert.equal(option.getOffAt.id, 'B');
  // 500 m to the top, 40 m across, 1000 m down.
  assert.ok(Math.abs(option.rideM - 1540) < 10, `${option.rideM} m`);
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

const publishedIndex = () =>
  indexSchema.parse(
    JSON.parse(readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8')),
  );

test('on the published index, options from real places come back in a fraction of a second', () => {
  const index = publishedIndex();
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

test('on the published index, every place offered where no ride goes has a way of its own', () => {
  const index = publishedIndex();
  const points = index.hotspots.filter((_, i) => i % 9 === 0);
  let noRides = 0;
  let offered = 0;
  for (const from of points)
    for (const { id, point } of points) {
      const start = from.point.coordinates;
      if (oneRideOptions(start, point.coordinates, index).options.length > 0) continue;
      noRides += 1;
      const place = { name: '', at: point.coordinates, hotspotId: id };
      for (const isFromPlace of [false, true])
        for (const { hotspot, name } of nearestParaPlaces(
          { place, from: start, isFromPlace },
          index,
        )) {
          const end = hotspot.point.coordinates;
          const ways = isFromPlace
            ? oneRideOptions(end, start, index)
            : oneRideOptions(start, end, index);
          assert.ok(ways.options.length > 0, `${from.name} and ${name}: no way`);
          offered += 1;
        }
    }
  assert.ok(noRides > 0 && offered > 0, `${noRides} plans with no ride, ${offered} places`);
});
