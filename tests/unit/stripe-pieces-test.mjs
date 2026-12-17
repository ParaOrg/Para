// The public map's stripes packed (src/features/routes/map/packing.ts, stripe-pieces.ts,
// stripe-source.ts): each road direction's line cut at the breaks its line file brought, each piece
// at its place, the set's stripes side by side and centred on the road; a line with none in its
// fixed lane; the pieces patched into their own source a direction at a time; and a tap measured
// to the piece it lands on (clearly-nearest.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/stripe-pieces-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec';
import { offsetAt, offsetsAtStops, packedCentre } from '../../src/features/routes/map/packing.ts';
import { stripePieces } from '../../src/features/routes/map/stripe-pieces.ts';
import {
  STRIPES_SRC,
  addStripeSource,
  drawnPiecesOn,
  setFacing,
  setLitStripes,
  syncStripes,
} from '../../src/features/routes/map/stripe-source.ts';
import {
  ACROSS,
  STRIPE_OFFSET,
  STRIPE_STOPS,
  footprint,
  laneCentre,
} from '../../src/features/routes/map/stripe-paint.ts';
import { clearlyNearest, setDrawnPieces } from '../../src/features/routes/map/clearly-nearest.ts';
import { keepStripeBreaks } from '../../src/features/routes/model/stripe-breaks.ts';

const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}, not ${expected}`);

/** A place's bits, as the publish writes them: bit i for ACROSS[i]. */
const placeOf = (liveries, side = 1) =>
  side * liveries.reduce((bits, livery) => bits | (1 << ACROSS.indexOf(livery)), 0);

/** Every set of road modes that holds `livery`. */
const setsWith = (livery) =>
  Array.from({ length: 32 }, (_, bits) => ACROSS.filter((_, i) => (bits >> i) & 1)).filter((set) =>
    set.includes(livery),
  );

test('packed, a set of stripes sits side by side in order across the road, a gap between each, centred', () => {
  for (const [, width, gap] of STRIPE_STOPS)
    for (const set of setsWith('jeep').concat(setsWith('bus'), setsWith('ejeep')))
      for (const side of [1, -1]) {
        const place = placeOf(set, side);
        // Each stripe's edges, read from the set's side, so left to right is ACROSS's order.
        const edges = set.map((livery) => {
          const centre = packedCentre(place, livery, width, gap) * side;
          return [centre - footprint(livery, width) / 2, centre + footprint(livery, width) / 2];
        });
        for (let i = 1; i < edges.length; i++)
          near(
            edges[i][0] - edges[i - 1][1],
            gap,
            `${set} at ${width}: the gap after ${set[i - 1]}`,
          );
        near(edges[0][0] + edges.at(-1)[1], 0, `${set} centred`);
      }
});

test('a bus beside an E-Jeep: right next to it, where fixed lanes left the jeep and UV Express lanes empty', () => {
  const place = placeOf(['bus', 'ejeep']);
  const [, width, gap] = STRIPE_STOPS[1];
  const bus = packedCentre(place, 'bus', width, gap);
  const ejeep = packedCentre(place, 'ejeep', width, gap);
  near(ejeep - bus, width / 2 + gap + (width + 2) / 2, 'edge to edge with a gap');
  assert.ok(ejeep - bus < laneCentre('ejeep', width, gap) - laneCentre('bus', width, gap));
  // A mode alone is centred, whichever side it is read from.
  for (const livery of ACROSS) {
    near(packedCentre(placeOf([livery]), livery, width, gap), 0, livery);
    near(packedCentre(placeOf([livery], -1), livery, width, gap), 0, `${livery}, −1`);
  }
});

test('a piece is drawn at its offsets: the layer reads them, linear between the stops as offsetAt is', () => {
  const offsets = offsetsAtStops('uv-express', placeOf(['bus', 'jeep', 'uv-express'], -1), -1);
  const properties = Object.fromEntries(STRIPE_STOPS.map(([z], i) => [`o${z}`, offsets[i]]));
  const expression = createPropertyExpression(
    STRIPE_OFFSET,
    'paint',
    latest.paint_line['line-offset'],
  ).value;
  for (const zoom of [14, 14.5, 15, 15.3, 16, 16.7, 18, 19])
    near(expression.evaluate({ zoom }, { properties }), offsetAt(offsets, zoom), `at ${zoom}`);
  near(expression.evaluate({ zoom: 16 }, { properties: {} }), 0, "the warm-up's speck, with none");
  // With no place, the fixed lane times the side.
  assert.deepEqual(
    offsetsAtStops('ejeep', null, -1),
    STRIPE_STOPS.map(([, w, gap]) => -laneCentre('ejeep', w, gap)),
  );
});

const LINE = [
  [121, 14.6],
  [121, 14.61],
  [121.01, 14.61],
  [121.01, 14.62],
];

test('a line is cut at its breaks, between its points, into pieces that meet', () => {
  const breaks = [
    [0, placeOf(['bus', 'jeep'])],
    [1.5, placeOf(['bus'])],
    [2, placeOf(['bus', 'ejeep'], -1)],
  ];
  const pieces = stripePieces(LINE, 'bus', breaks, 1);
  assert.deepEqual(
    pieces.map((p) => p.line),
    [
      [LINE[0], LINE[1], [121.005, 14.61]],
      [[121.005, 14.61], LINE[2]],
      [LINE[2], LINE[3]],
    ],
  );
  assert.deepEqual(
    pieces.map((p) => p.place),
    breaks.map(([, place]) => place),
  );
  near(pieces[1].offsets[1], 0, 'the bus alone, centred');
  assert.ok(pieces[0].offsets[1] < 0 && pieces[2].offsets[1] > 0, 'left of the jeep, then −1');
});

test('a line with no breaks, or none it can be cut at, is one piece in its fixed lane', () => {
  const fixed = [{ line: LINE, place: 0, offsets: offsetsAtStops('bus', null, -1) }];
  assert.deepEqual(stripePieces(LINE, 'bus', undefined, -1), fixed);
  for (const breaks of [
    [],
    [[0.5, 2]],
    [
      [0, 2],
      [0, 6],
    ],
    [
      [0, 2],
      [3, 6],
    ],
    [[0, 0]],
    [[0, 2.5]],
    [[0, 32]],
  ])
    assert.deepEqual(stripePieces(LINE, 'bus', breaks, -1), fixed, JSON.stringify(breaks));
});

/** A direction of `mode` along `line`, its file's breaks kept under that line. Sample data. */
function direction(id, mode, line, breaks, laneSide) {
  const shape = { type: 'LineString', coordinates: line };
  if (breaks) keepStripeBreaks(shape, breaks);
  return {
    id,
    routeId: id,
    route: { id, mode, name: id },
    shape,
    ...(laneSide ? { laneSide } : {}),
  };
}

/** A stand-in map with the stripes' source, recording what is sent to it. */
function stripesMap() {
  const sent = [];
  const sources = new Map();
  const map = {
    sent,
    getSource: (id) => sources.get(id),
    addSource: (id, spec) =>
      sources.set(id, {
        spec,
        setData: (data) => sent.push({ setData: data }),
        updateData: (diff) => sent.push({ updateData: diff }),
      }),
    on: () => {},
  };
  addStripeSource(map);
  return map;
}

test('the source lays out every road direction once, then patches only a direction whose line changed', () => {
  const map = stripesMap();
  assert.equal(map.getSource(STRIPES_SRC).spec.promoteId, 'key');
  const bus = direction('bus', 'bus', LINE, [
    [0, placeOf(['bus', 'jeep'])],
    [1.5, placeOf(['bus'])],
  ]);
  const jeep = direction('jeep', 'jeepney', LINE.slice(0, 2));
  const ferry = direction('ferry', 'ferry', LINE);
  const lrt = direction('lrt', 'jeepney', LINE);
  const train = { ...lrt, route: { ...lrt.route, routeCode: 'LRT-1' } };
  syncStripes(map, [bus, jeep, ferry, train]);
  const [{ setData }] = map.sent;
  assert.deepEqual(
    setData.features.map((f) => f.properties.key),
    ['bus/0', 'bus/1', 'jeep/0'],
  );
  assert.deepEqual(Object.keys(setData.features[0].properties), [
    'key',
    'id',
    'routeId',
    'mode',
    'place',
    'o15',
    'o16',
    'o18',
  ]);
  // The same rows again: nothing sent.
  syncStripes(map, [bus, jeep, ferry, train]);
  assert.equal(map.sent.length, 1);
  // The bus's full line arrives, with breaks of its own: its pieces alone go and come.
  const full = direction('bus', 'bus', [...LINE, [121.02, 14.62]], [[0, placeOf(['bus'])]]);
  syncStripes(map, [full, jeep, ferry, train]);
  const [, { updateData }] = map.sent;
  assert.deepEqual(updateData.remove, ['bus/0', 'bus/1']);
  assert.deepEqual(
    updateData.add.map((f) => f.properties.key),
    ['bus/0'],
  );
  // A direction gone takes its pieces with it.
  syncStripes(map, [full]);
  assert.deepEqual(map.sent[2].updateData, { remove: ['jeep/0'], add: [] });
});

test('a tap is measured to the piece of stripe it lands on, where the stripes are drawn', () => {
  // On the screen, the map's coordinates; at 18. An E-Jeep running east along y 0, packed with a
  // bus and a jeep that run elsewhere on the screen: its stripe 7.3 px below its centreline.
  const ejeepLine = [
    [0, 0],
    [200, 0],
  ];
  const place = placeOf(['bus', 'jeep', 'ejeep']);
  const map = {
    ...stripesMap(),
    project: ([x, y]) => ({ x, y }),
    unproject: ([x, y]) => ({ lng: x, lat: y }),
    getZoom: () => 18,
  };
  syncStripes(map, [direction('ejeep', 'e_jeepney', ejeepLine, [[0, place]])]);
  near(packedCentre(place, 'ejeep', 5.5, 1.8), 7.3, 'the E-Jeep at 18');
  const feature = (id, routeId, y) => ({
    properties: { id, routeId },
    geometry: {
      type: 'LineString',
      coordinates: [
        [0, y],
        [200, y],
      ],
    },
  });
  // A route whose line the stripes don't draw, 20 px below: measured to its centreline.
  const features = [feature('ejeep', 'ejeep', 0), feature('other', 'other', 20)];
  const onStripe = { x: 100, y: 7.3 };
  assert.equal(clearlyNearest(map, onStripe, features).length, 2, 'to centrelines: a question');
  setDrawnPieces(map, drawnPiecesOn(map));
  setFacing(map, ['ejeep']);
  assert.deepEqual(
    clearlyNearest(map, onStripe, features).map((f) => f.properties.routeId),
    ['ejeep'],
  );
  // The same line cut by the tiles into two features is measured once, and still wins.
  assert.deepEqual(
    clearlyNearest(map, onStripe, [...features, feature('ejeep', 'ejeep', 0)]).map(
      (f) => f.properties.id,
    ),
    ['ejeep', 'ejeep'],
  );
  // Lit and facing: the lit line drawn over the stripe, on the centreline, is measured too. A tap
  // on it, with another route 12 px off, is the E-Jeep's; to the stripe alone, 7.3 px off, it isn't.
  const onLine = { x: 100, y: 0 };
  const beside = [feature('ejeep', 'ejeep', 0), feature('other', 'other', 12)];
  assert.equal(clearlyNearest(map, onLine, beside).length, 2, 'to the stripe alone: a question');
  setLitStripes(map, ['ejeep']);
  assert.deepEqual(
    clearlyNearest(map, onLine, beside).map((f) => f.properties.routeId),
    ['ejeep'],
  );
  setLitStripes(map, []);
  // Lit but not facing, the E-Jeep's stripe isn't drawn: the lit layers draw it on its centreline.
  setFacing(map, ['other']);
  assert.equal(clearlyNearest(map, onStripe, features).length, 2);
  setFacing(map, ['ejeep']);
  // Below the stripes, every line on its centreline.
  const far = { ...map, getZoom: () => 14 };
  setDrawnPieces(far, drawnPiecesOn(map));
  assert.equal(clearlyNearest(far, onStripe, features).length, 2);
});

test('a tap projects only the part of a drawn line near it, and a route with none near is not nearest', () => {
  // On the screen, the map's coordinates; at 18. A bus whose line runs 2 km of screen away and
  // back, and the E-Jeep beside the tap: the far points are never projected.
  let projected = 0;
  const map = {
    ...stripesMap(),
    project: ([x, y]) => (projected++, { x, y }),
    unproject: ([x, y]) => ({ lng: x, lat: y }),
    getZoom: () => 18,
  };
  const away = Array.from({ length: 50 }, (_, k) => [100 + 40 * k, 0]);
  const bus = direction(
    'bus',
    'bus',
    [[0, 0], ...away, [2100, 300], [0, 300]],
    [[0, placeOf(['bus'])]],
  );
  const ejeep = direction('ejeep', 'e_jeepney', [
    [0, 40],
    [200, 40],
  ]);
  syncStripes(map, [bus, ejeep]);
  setDrawnPieces(map, drawnPiecesOn(map));
  setFacing(map, ['bus', 'ejeep']);
  const feature = (id, y) => ({
    properties: { id, routeId: id },
    geometry: {
      type: 'LineString',
      coordinates: [
        [0, y],
        [200, y],
      ],
    },
  });
  const onBus = { x: 100, y: 0 };
  assert.deepEqual(
    clearlyNearest(map, onBus, [feature('bus', 0), feature('ejeep', 40)]).map(
      (f) => f.properties.id,
    ),
    ['bus'],
  );
  assert.ok(projected < 12, `${projected} points projected`);
  // The tap far from both: neither measured, so neither is clearly nearest.
  const offBoth = { x: 1000, y: 1000 };
  assert.equal(clearlyNearest(map, offBoth, [feature('bus', 0), feature('ejeep', 40)]).length, 2);
});
