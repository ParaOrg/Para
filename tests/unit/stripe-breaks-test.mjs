// Where each road direction's stripe steps sideways (scripts/publish/stripe-breaks.mjs): its line cut
// into stretches by the set of road modes running alongside it, each written with its place, the
// set's bits times the side it is read from; a stretch under 100 m keeping the packing before it.
// The map packs each set towards the road's centre (src/features/routes/map/packing.ts), and the
// line file carries the breaks to it (scripts/publish/line-file.mjs, published/fetch-line.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/stripe-breaks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { M_PER_DEG } from '../../src/shared/utils/geo.ts';
import { laneBit, stripeBreaks } from '../../scripts/publish/stripe-breaks.mjs';
import { laneSides } from '../../scripts/publish/lane-sides.mjs';
import { lineFileText } from '../../scripts/publish/line-file.mjs';
import { LANE } from '../../src/features/routes/model/lanes.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { stripeBreaksOf } from '../../src/features/routes/model/stripe-breaks.ts';
import { packedCentre } from '../../src/features/routes/map/packing.ts';
import { ACROSS } from '../../src/features/routes/map/stripe-paint.ts';

const LAT = 14.6;
/** A point `east` and `north` metres from a spot in Manila. */
const at = ([east, north]) => [
  121 + east / (M_PER_DEG * Math.cos((LAT * Math.PI) / 180)),
  LAT + north / M_PER_DEG,
];

/** A drawn direction of `mode` through `points` (metres east and north). Sample data. */
const direction = (id, mode, points) => ({
  id,
  routeId: id.split('-')[0],
  name: `${id} way`,
  route: { id: id.split('-')[0], mode, name: `Route ${id}` },
  shape: { type: 'LineString', coordinates: points.map(at) },
});

/** The breaks of every direction, by id, with their lane sides worked out as the publish does. */
const breaksOf = (directions) =>
  Object.fromEntries(stripeBreaks(directions, laneSides(directions).sides).breaks);

const [CAROUSEL, BUS, JEEP, UV, EJEEP] = [-2, -1, 0, 1, 2].map(laneBit);
const NORTH = [
  [0, 0],
  [0, 2000],
];
const SOUTH = [
  [4, 2000],
  [4, 0],
];

/** Where a direction's place puts its stripe at z16, in px to the right of its drawing way. */
const px = (place, livery) => packedCentre(place, livery, 3.85, 1.25);

test("a place's bits are the lanes from the road's left, as the map reads them", () => {
  assert.deepEqual(
    ACROSS.map((livery) => laneBit(LANE[livery])),
    [CAROUSEL, BUS, JEEP, UV, EJEEP],
  );
});

test('a bus and an E-Jeep sharing a road the same way are packed side by side, one place the whole way', () => {
  const breaks = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('ejeep-out', 'e_jeepney', [
      [3, -300],
      [3, 2300],
    ]),
  ]);
  const both = BUS | EJEEP;
  assert.deepEqual(breaks['bus-out'], [[0, breaks['bus-out'][0][1]]]);
  assert.equal(Math.abs(breaks['bus-out'][0][1]), both, 'the bus with the E-Jeep');
  // Read from the same side, so the bus on the left of the road and the E-Jeep on its right,
  // next to each other: a gap between them, no lane left empty.
  const side = Math.sign(breaks['bus-out'][0][1]);
  const ejeepBreaks = breaks['ejeep-out'];
  const shared = ejeepBreaks.find(([, place]) => Math.abs(place) === both);
  assert.ok(shared, JSON.stringify(ejeepBreaks));
  assert.equal(Math.sign(shared[1]), side);
  const bus = px(both * side, 'bus');
  const ejeep = px(shared[1], 'ejeep');
  assert.ok(Math.sign(ejeep) === -Math.sign(bus), 'either side of the centre');
  // Edge to edge: the bus's half width, the gap, the E-Jeep's half width with its casing.
  assert.ok(Math.abs(Math.abs(ejeep - bus) - (3.85 / 2 + 1.25 + (3.85 + 2) / 2)) < 1e-9);
  // Past the bus's ends the E-Jeep runs alone, centred.
  assert.deepEqual(ejeepBreaks[0], [0, EJEEP]);
  assert.equal(ejeepBreaks.at(-1)[1], EJEEP);
});

test('a jeep leaving a shared road: both stripes step where it turns, to the centre', () => {
  const jeep = [
    [3, 0],
    [3, 1000],
    [1000, 1000],
  ];
  const breaks = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('jeep-out', 'jeepney', jeep),
  ]);
  // The bus: with the jeep, then alone, the step about 1000 m up its 2000 m line.
  const [first, second] = breaks['bus-out'];
  assert.equal(breaks['bus-out'].length, 2);
  assert.equal(Math.abs(first[1]), BUS | JEEP);
  assert.deepEqual(second[1], BUS);
  assert.ok(Math.abs(second[0] - 0.5) <= 0.015, `stepped at ${second[0] * 2000} m, not near 1000`);
  // The jeep: with the bus up to its corner (its point 1), then alone.
  const [jeepFirst, jeepSecond] = breaks['jeep-out'];
  assert.equal(breaks['jeep-out'].length, 2);
  assert.equal(Math.abs(jeepFirst[1]), BUS | JEEP);
  assert.deepEqual(jeepSecond[1], JEEP);
  assert.ok(Math.abs(jeepSecond[0] - 1) <= 0.015, `stepped at ${jeepSecond[0]}, not at the corner`);
  // On the shared stretch, the jeep is on the other side of the road from the bus.
  assert.equal(Math.sign(px(first[1], 'bus')), -Math.sign(px(jeepFirst[1], 'jeep')));
});

test("a jeep running the other way from a bus takes the bus's side turned, so it still sits across from it", () => {
  const breaks = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('jeep-back', 'jeepney', SOUTH),
  ]);
  const [bus] = breaks['bus-out'];
  const [jeep] = breaks['jeep-back'];
  assert.equal(Math.abs(bus[1]), BUS | JEEP);
  assert.equal(Math.abs(jeep[1]), BUS | JEEP);
  // Opposite ways, so opposite signs: drawn to the right of opposite ways, the two land on
  // opposite sides of the road, the bus on its left, the jeep on its right.
  assert.equal(Math.sign(jeep[1]), -Math.sign(bus[1]));
  assert.equal(Math.sign(px(bus[1], 'bus')), Math.sign(px(jeep[1], 'jeep')));
});

test("a route's two directions on one road, with an E-Jeep: the same set, read from opposite sides", () => {
  const breaks = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('bus-back', 'bus', SOUTH),
    direction('ejeep-out', 'e_jeepney', [
      [2, 0],
      [2, 2000],
    ]),
  ]);
  const [[, out]] = breaks['bus-out'];
  const [[, back]] = breaks['bus-back'];
  assert.equal(Math.abs(out), BUS | EJEEP);
  assert.equal(back, -out, 'one route, one stripe, on the same side of the road either way');
});

test('three lines across a wide road, the middle one alone within 12 m of both others, draw one set', () => {
  const road = (east) => [
    [east, 0],
    [east, 2000],
  ];
  const rows = [
    direction('bus-out', 'bus', road(0)),
    direction('jeep-out', 'jeepney', road(8)),
    direction('uv-out', 'uv_express', road(16)),
  ];
  const result = stripeBreaks(rows, laneSides(rows).sides);
  const breaks = Object.fromEntries(result.breaks);
  // The bus and the UV Express, 16 m apart, are not alongside each other: each still draws the
  // UV Express's, or the bus's, stripe beside its own, as the jeep between them does.
  for (const id of ['bus-out', 'jeep-out', 'uv-out']) {
    assert.equal(breaks[id].length, 1, `${id}: ${JSON.stringify(breaks[id])}`);
    assert.equal(Math.abs(breaks[id][0][1]), BUS | JEEP | UV, id);
  }
  assert.equal(result.disagreeMetres, 0);
  assert.ok(result.linkedMetres > 4 * 1900, 'the bus and the UV Express each beside the jeep');
  // Read from one side, so three stripes in order: bus, jeep, UV Express.
  const across = [
    px(breaks['bus-out'][0][1], 'bus'),
    px(breaks['jeep-out'][0][1], 'jeep'),
    px(breaks['uv-out'][0][1], 'uv-express'),
  ].map((offset) => offset * Math.sign(breaks['bus-out'][0][1]));
  assert.deepEqual(
    [...across].sort((a, b) => a - b),
    across,
  );
});

test('a stretch under 100 m that one line smooths away comes back where the lines beside it keep it', () => {
  // The jeep runs with the bus to 1000 m and turns off; the UV Express joins at 950 m. On the bus,
  // all three for 50 m: its own smoothing gives that the jeep's set, but the jeep and the UV
  // Express are both beside it there, so the 50 m comes back, and every line draws one set.
  const rows = [
    direction('bus-out', 'bus', NORTH),
    direction('jeep-out', 'jeepney', [
      [-3, 0],
      [-3, 1000],
      [-500, 1000],
    ]),
    direction('uv-out', 'uv_express', [
      [500, 950],
      [3, 950],
      [3, 2000],
    ]),
  ];
  const result = stripeBreaks(rows, laneSides(rows).sides);
  assert.equal(result.disagreeMetres, 0);
  const breaks = Object.fromEntries(result.breaks);
  assert.deepEqual(
    breaks['bus-out'].map(([, place]) => Math.abs(place)),
    [BUS | JEEP, BUS | JEEP | UV, BUS | UV],
  );
  assert.ok(Math.abs(breaks['bus-out'][2][0] - breaks['bus-out'][1][0] - 0.025) < 0.01);
});

test('a jeep beside one bus and then another on the other side steps across with them', () => {
  // Two buses each 1 km of the jeep's road, their lane sides opposite: the jeep sits across the
  // road from each in turn, so it never covers either's stripe.
  const rows = [
    direction('jeep-out', 'jeepney', NORTH),
    direction('first-out', 'bus', [
      [3, 0],
      [3, 1000],
      [500, 1000],
    ]),
    direction('second-out', 'bus', [
      [-500, 1000],
      [-3, 1000],
      [-3, 2000],
    ]),
  ];
  const sides = new Map([
    ['first-out', 1],
    ['second-out', -1],
  ]);
  const breaks = Object.fromEntries(stripeBreaks(rows, sides).breaks);
  assert.deepEqual(
    breaks['jeep-out'].map(([, place]) => place),
    [BUS | JEEP, -(BUS | JEEP)],
  );
  assert.ok(Math.abs(breaks['jeep-out'][1][0] - 0.5) < 0.01, JSON.stringify(breaks['jeep-out']));
  assert.deepEqual(breaks['first-out'][0], [0, BUS | JEEP]);
  assert.equal(breaks['second-out'].at(-1)[1], -(BUS | JEEP));
});

test('a companion under 100 m is ignored, and a gap under 100 m in a shared run keeps the packing', () => {
  const briefly = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('uv-out', 'uv_express', [
      [-500, 960],
      [3, 960],
      [3, 1040],
      [500, 1040],
    ]),
  ]);
  assert.deepEqual(briefly['bus-out'], [[0, BUS]], 'an 80 m run alongside steps nothing');
  // The jeep jogs 25 m off the bus's road for 30 m: about 75 m of its line, and 40 m of the bus's,
  // not alongside.
  const jog = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('jeep-out', 'jeepney', [
      [3, 0],
      [3, 985],
      [25, 985],
      [25, 1015],
      [3, 1015],
      [3, 2000],
    ]),
  ]);
  assert.equal(jog['bus-out'].length, 1, JSON.stringify(jog['bus-out']));
  assert.equal(Math.abs(jog['bus-out'][0][1]), BUS | JEEP);
  assert.equal(jog['jeep-out'].length, 1, JSON.stringify(jog['jeep-out']));
  // 150 m alongside is a stretch: stepped into and out of.
  const longer = breaksOf([
    direction('bus-out', 'bus', NORTH),
    direction('uv-out', 'uv_express', [
      [-500, 900],
      [3, 900],
      [3, 1050],
      [500, 1050],
    ]),
  ]);
  assert.deepEqual(
    longer['bus-out'].map(([, place]) => Math.abs(place)),
    [BUS, BUS | UV, BUS],
  );
});

test('the Carousel, a bus, a jeep and a UV Express on one road: one set, four places in order', () => {
  const road = (east) => [
    [east, 0],
    [east, 2000],
  ];
  const breaks = breaksOf([
    direction('carousel-out', 'busway', road(0)),
    direction('bus-out', 'bus', road(2)),
    direction('jeep-out', 'jeepney', road(4)),
    direction('uv-out', 'uv_express', road(6)),
  ]);
  const set = CAROUSEL | BUS | JEEP | UV;
  const places = Object.fromEntries(Object.entries(breaks).map(([id, [[, place]]]) => [id, place]));
  for (const [id, place] of Object.entries(places)) {
    assert.equal(breaks[id].length, 1, id);
    assert.equal(Math.abs(place), set, id);
  }
  // Left to right of the road: Carousel, bus, jeep, UV Express, all read from one side.
  const across = [
    px(places['carousel-out'], 'edsa-carousel'),
    px(places['bus-out'], 'bus'),
    px(places['jeep-out'], 'jeep'),
    px(places['uv-out'], 'uv-express'),
  ].map((offset) => offset * Math.sign(places['bus-out']));
  assert.deepEqual(
    [...across].sort((a, b) => a - b),
    across,
  );
  // Centred: the outer edges, the Carousel's and the cased UV Express's, as far either side.
  const left = across[0] - 3.85 / 2;
  const right = across[3] + (3.85 + 2) / 2;
  assert.ok(Math.abs(left + right) < 1e-9, `${left} … ${right}`);
});

test('a jeep alone, and a bus alone, are one centred stretch; trains and the ferry have none', () => {
  const breaks = breaksOf([
    direction('jeep-out', 'jeepney', NORTH),
    direction('bus-out', 'bus', [
      [3000, 0],
      [3000, 2000],
    ]),
    direction('lrt-out', 'lrt', NORTH),
    direction('ferry-out', 'ferry', NORTH),
  ]);
  assert.deepEqual(breaks, { 'jeep-out': [[0, JEEP]], 'bus-out': [[0, BUS]] });
  assert.equal(px(BUS, 'bus'), 0);
});

test('the breaks do not depend on the order of the rows', () => {
  const rows = [
    direction('bus-out', 'bus', NORTH),
    direction('jeep-out', 'jeepney', [
      [3, 0],
      [3, 1000],
      [1000, 1000],
    ]),
    direction('ejeep-back', 'e_jeepney', SOUTH),
  ];
  assert.deepEqual(breaksOf([...rows].reverse()), breaksOf(rows));
});

test("the line file carries the breaks last, and the reader keeps them by the file's line", () => {
  const bus = direction('bus-out', 'bus', NORTH);
  const breaks = [
    [0, -(BUS | JEEP)],
    [0.5, BUS],
  ];
  const text = lineFileText(bus, [], [], undefined, breaks);
  const file = JSON.parse(text);
  assert.deepEqual(Object.keys(file).at(-1), 'stripes');
  assert.deepEqual(file.stripes, breaks);
  const shape = readLineFile(file, 'bus-out');
  assert.deepEqual(stripeBreaksOf(shape), breaks);
  // A file without them, or with something else under the name, reads as none.
  assert.equal(JSON.parse(lineFileText(bus, [], [])).stripes, undefined);
  assert.equal(stripeBreaksOf(readLineFile({ ...file, stripes: 'packed' }, 'bus-out')), undefined);
  assert.throws(() => lineFileText(bus, [], [], undefined, [[0, 'bus']]), /stripe breaks/);
});
