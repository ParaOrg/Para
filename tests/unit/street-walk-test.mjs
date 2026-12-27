// The street-walk spike (.scratch/street-walk-spike/README.md): the walk from a point to a place
// to board along the streets of the basemap's own tiles. First the rules on small made-up
// streets, then four real z14 tiles of tiles.para-commute.org (tests/unit/fixtures/street-walk,
// the `transportation` layer only, © OpenStreetMap contributors, ODbL).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/street-walk-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import { streetWalk } from '../../src/features/routes/geo/street-walk.ts';
import { M_PER_DEG, haversine, pointToSegmentM } from '../../src/shared/utils/geo.ts';

// ---- made-up streets, in metres east and north of a point in Manila

const ORIGIN = [121.0, 14.6];
const X_SCALE = M_PER_DEG * Math.cos((ORIGIN[1] * Math.PI) / 180);
const at = (x, y) => [ORIGIN[0] + x / X_SCALE, ORIGIN[1] + y / M_PER_DEG];
const way = (points, properties = { class: 'minor' }, tile) => ({
  lines: [points.map(([x, y]) => at(x, y))],
  properties,
  ...(tile ? { tile } : {}),
});
const passesNear = (walk, [x, y], within = 2) =>
  walk.coordinates.some(
    (p, k) => k > 0 && pointToSegmentM(at(x, y), walk.coordinates[k - 1], p) <= within,
  );

test('a side street that ends on the middle of a main street meets it', () => {
  const main = way([
    [-200, 0],
    [200, 0],
  ]);
  const side = way([
    [0, -150],
    [0, 0.4],
  ]);
  const walk = streetWalk(at(2, -140), at(150, 3), [main, side]);
  assert.equal(walk.straightBecause, null);
  assert.ok(Math.abs(walk.metres - 293) < 6, `${walk.metres}`);
  assert.ok(passesNear(walk, [0, 0]));
});

test('two streets that cross with no shared point meet at the crossing', () => {
  const walk = streetWalk(at(2, -150), at(150, 2), [
    way([
      [-200, 0],
      [200, 0],
    ]),
    way([
      [0, -200],
      [0, 200],
    ]),
  ]);
  assert.equal(walk.straightBecause, null);
  assert.ok(Math.abs(walk.metres - 304) < 6, `${walk.metres}`);
});

test('a street under a bridge does not meet it', () => {
  const streets = (bridge) => [
    way([
      [-200, 0],
      [200, 0],
    ]),
    way([
      [-200, 200],
      [200, 200],
    ]),
    way([
      [-150, 0],
      [-150, 200],
    ]),
    way(
      [
        [0, -200],
        [0, 200],
      ],
      bridge,
    ),
  ];
  const [start, goal] = [at(10, 3), at(10, 197)];
  const over = streetWalk(
    start,
    goal,
    streets({ class: 'secondary', brunnel: 'bridge', layer: 1 }),
  );
  assert.equal(over.straightBecause, null);
  assert.ok(over.metres > 500, `round the block, not up the bridge: ${over.metres}`);
  const level = streetWalk(start, goal, streets({ class: 'secondary' }));
  assert.ok(level.metres < 230, `${level.metres}`);
});

test('one-way streets are walked either way, and motorways and trunk roads not at all', () => {
  const oneWay = streetWalk(at(190, 2), at(-190, 2), [
    way(
      [
        [-200, 0],
        [200, 0],
      ],
      { class: 'secondary', oneway: 1 },
    ),
  ]);
  assert.equal(oneWay.straightBecause, null);
  const motorway = way(
    [
      [-200, 0],
      [200, 0],
    ],
    { class: 'motorway' },
  );
  assert.equal(streetWalk(at(190, 2), at(-190, 2), [motorway]).straightBecause, 'no-streets');
  // Trunk is EDSA's main lanes and Roxas Boulevard alike, and neither is walked.
  const trunk = way(
    [
      [-200, 0],
      [200, 0],
    ],
    { class: 'trunk' },
  );
  assert.equal(streetWalk(at(190, 2), at(-190, 2), [trunk]).straightBecause, 'no-streets');
});

test('a street cut at a tile edge joins its other half, and its buffer copy does not double it', () => {
  // The edge between z14 tile columns 13700 and 13701, about 121.047°E: each tile carries 6 m past it.
  const edge = (13701 / 2 ** 14) * 360 - 180;
  const edgeX = (edge - ORIGIN[0]) * X_SCALE;
  const west = way(
    [
      [edgeX - 100, 0],
      [edgeX + 6, 0],
    ],
    { class: 'minor' },
    { z: 14, x: 13700, y: 7520 },
  );
  const east = way(
    [
      [edgeX - 6, 0.3],
      [edgeX + 100, 0.3],
    ],
    { class: 'minor' },
    { z: 14, x: 13701, y: 7520 },
  );
  const walk = streetWalk(at(edgeX - 90, 2), at(edgeX + 90, 2), [west, east]);
  assert.equal(walk.straightBecause, null);
  assert.ok(Math.abs(walk.metres - 184) < 4, `${walk.metres}`);
});

test('when the streets give no walk, it is the straight line and says why', () => {
  const [start, goal] = [at(0, 0), at(300, 0)];
  assert.equal(streetWalk(start, goal, []).straightBecause, 'no-streets');
  const far = streetWalk(start, goal, [
    way([
      [0, 180],
      [300, 180],
    ]),
  ]);
  assert.equal(far.straightBecause, 'far-from-streets');
  assert.deepEqual(far.coordinates, [start, goal]);
  assert.equal(Math.round(far.metres), Math.round(haversine(start, goal)));
  const apart = streetWalk(start, goal, [
    way([
      [-50, 5],
      [100, 5],
    ]),
    way([
      [200, 5],
      [350, 5],
    ]),
  ]);
  assert.equal(apart.straightBecause, 'no-path');
  // A street that spirals out and back round the box: 1.6 km to go 60 m.
  const spiral = way([
    [0, 5],
    [0, 190],
    [-190, 190],
    [-190, -190],
    [250, -190],
    [250, -10],
    [60, -10],
  ]);
  assert.equal(streetWalk(start, at(60, 0), [spiral]).straightBecause, 'detour');
});

// ---- four real tiles: Quiapo, Lawton, España–UST and Cubao

const FIXTURES = new URL('./fixtures/street-walk/', import.meta.url);
const tileWays = readdirSync(FIXTURES).flatMap((name) => {
  const tile = JSON.parse(gunzipSync(readFileSync(new URL(name, FIXTURES))).toString());
  const n = 2 ** tile.z;
  const lngLat = (px, py) => {
    const lng = ((tile.x + px / tile.extent) / n) * 360 - 180;
    const y = Math.PI - (2 * Math.PI * (tile.y + py / tile.extent)) / n;
    return [lng, (Math.atan(Math.sinh(y)) * 180) / Math.PI];
  };
  return tile.features.map((feature) => ({
    lines: feature.g.map((ring) => {
      const points = [];
      for (let k = 0; k < ring.length; k += 2) points.push(lngLat(ring[k], ring[k + 1]));
      return points;
    }),
    properties: feature.p,
    tile: { z: tile.z, x: tile.x, y: tile.y },
  }));
});

// Measured on the tiles of 2026-12-18; the README holds the drawings and the streets each takes.
const SAMPLES = [
  {
    id: 'Quiapo Church to Quezon Boulevard',
    start: [120.9837, 14.5987],
    board: [120.98463, 14.6009],
    metres: 308,
  },
  {
    id: 'Quiapo Church to Rizal Avenue, by Carriedo',
    start: [120.9837, 14.5987],
    board: [120.98142, 14.59955],
    metres: 317,
  },
  {
    id: 'Liwasang Bonifacio to Villegas',
    start: [120.9805, 14.5947],
    board: [120.98188, 14.59255],
    metres: 305,
  },
  {
    id: 'inside UST to España',
    start: [120.989, 14.6098],
    board: [120.98951, 14.60679],
    metres: 459,
  },
  { id: 'Dapitan to Lacson', start: [120.991, 14.6125], board: [120.99182, 14.61084], metres: 259 },
  {
    id: 'Port Area to Bonifacio Drive',
    start: [120.9705, 14.5875],
    board: [120.97166, 14.58968],
    metres: 519,
  },
  { id: 'across EDSA at Cubao', start: [121.05, 14.62], board: [121.053, 14.6196], metres: 510 },
];

for (const sample of SAMPLES) {
  test(`along the streets: ${sample.id}`, () => {
    const walk = streetWalk(sample.start, sample.board, tileWays);
    assert.equal(walk.straightBecause, null);
    assert.ok(Math.abs(walk.metres - sample.metres) < 15, `${walk.metres} m`);
    assert.deepEqual(walk.coordinates.at(0), sample.start);
    assert.deepEqual(walk.coordinates.at(-1), sample.board);
  });
}

test('across EDSA at Cubao the walk takes the Araneta–Cubao footbridge, and without it gives up', () => {
  const footbridges = JSON.parse(
    readFileSync(new URL('../../public/data/footbridges.v1.json', import.meta.url), 'utf8'),
  ).footbridges;
  const [a, b] = footbridges.find((f) => f.name === 'Araneta - Cubao Footbridge').lines[0];
  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const { start, board } = SAMPLES.at(-1);
  const walk = streetWalk(start, board, tileWays);
  const nearest = Math.min(
    ...walk.coordinates.slice(1).map((p, k) => pointToSegmentM(middle, walk.coordinates[k], p)),
  );
  assert.ok(nearest < 6, `${nearest} m from the footbridge`);
  const isFootbridge = (w) =>
    w.properties.class === 'path' &&
    ((w.properties.layer ?? 0) >= 1 || w.properties.brunnel === 'bridge');
  const without = streetWalk(
    start,
    board,
    tileWays.filter((w) => !isFootbridge(w)),
  );
  assert.equal(without.straightBecause, 'no-path');
});
