// The relinks (scripts/relink/): the station relink plans the station links a road route is owed
// under servedBy, by the studio's own save rule, and never a ferry's or a train's road hintuan; the
// beside relink, the links to the hintuans beside a road route's line (ADR 0013), never one across
// the road, and never one the line passes, which is not its to add.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/relink-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planRelink as planBeside,
  relinkSql as besideSql,
} from '../../scripts/relink/relink-beside.mjs';
import { planRelink, relinkSql } from '../../scripts/relink/relink-stations.mjs';

const ring = (lng, r = 0.0002) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng - r, -r],
      [lng + r, -r],
      [lng + r, r],
      [lng - r, r],
      [lng - r, -r],
    ],
  ],
});
const stop = (id, lng, line = null) => ({
  id,
  name: id,
  informal: null,
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [lng, 0] },
  area: ring(lng),
  line,
});
const LINE = {
  type: 'LineString',
  coordinates: [
    [0, 0],
    [0.01, 0],
    [0.02, 0],
    [0.03, 0],
  ],
};
const direction = (id, mode, routeCode = null) => ({
  id,
  direction_name: id,
  shape: LINE,
  route: { id: `r-${id}`, mode, route_code: routeCode, is_loop: false },
});
const hotspotRows = [
  stop('jeep-stop', 0.005),
  stop('lrt', 0.015, 'LRT-1'),
  stop('pier', 0.025, 'PRFS'),
];

test('a road route is owed the train station it passes, not the ferry station', () => {
  const { add, other } = planRelink({
    directionRows: [direction('jeep', 'jeepney')],
    hotspotRows,
    linkRows: [{ route_variant_id: 'jeep', stop_id: 'jeep-stop', stop_sequence: 0 }],
  });
  assert.deepEqual(
    add.map((a) => [a.variantId, a.stopId, a.sequence]),
    [['jeep', 'lrt', 1]],
  );
  assert.deepEqual(other, []);
});

test('a train is owed nothing new, and a link already there is not added again', () => {
  const { add } = planRelink({
    directionRows: [direction('train', 'lrt', 'LRT-1'), direction('jeep', 'jeepney')],
    hotspotRows,
    linkRows: [
      { route_variant_id: 'train', stop_id: 'lrt', stop_sequence: 1 },
      { route_variant_id: 'jeep', stop_id: 'jeep-stop', stop_sequence: 0 },
      { route_variant_id: 'jeep', stop_id: 'lrt', stop_sequence: 1 },
    ],
  });
  assert.deepEqual(add, []);
});

test('the SQL adds only, guarded by open drafts and changed subjects, and the revert removes the same pairs', () => {
  const add = [
    { variantId: 'v', routeId: 'r', routeRevision: 7, stopId: 's', stopRevision: 2, sequence: 3 },
  ];
  const { check, apply, revert } = relinkSql(add);
  assert.match(apply, /on conflict \(route_variant_id, stop_id\) do nothing/);
  assert.match(apply, /from public\.draft d/);
  assert.match(
    apply,
    /r\.revision <> w\.rev or r\.status <> 'approved'/,
    'refuses a route changed since',
  );
  assert.match(apply, /\('r'::uuid, 7\)/);
  assert.match(apply, /\('s'::uuid, 2\)/);
  assert.match(revert, /from public\.draft d/);
  assert.doesNotMatch(apply, /delete from|update public/i);
  assert.match(revert, /delete from public\.route_stop/);
  assert.doesNotMatch(check, /insert into|delete from|update public/i);
});

/** A 30 m box `offM` metres north (+) or south (-) of the equator at `lng`, 4 m deep. */
const besideBox = (id, lng, offM) => {
  const m = 1 / 111_320;
  const [s, n] = offM > 0 ? [offM * m, (offM + 4) * m] : [(offM - 4) * m, offM * m];
  const e = lng + 30 * m;
  return {
    ...stop(id, lng),
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [lng, s],
          [e, s],
          [e, n],
          [lng, n],
          [lng, s],
        ],
      ],
    },
  };
};

test('the beside relink plans the box on the right of travel, not the one across the road, nor one the line passes', () => {
  const ends = [
    { ...stop('head', 0), kind: 'terminal' },
    { ...stop('tail', 0.03), kind: 'terminal' },
  ];
  const jeep = {
    ...direction('jeep', 'jeepney'),
    reversed: false,
    route: { id: 'r-jeep', mode: 'jeepney', head_stop_id: 'head', tail_stop_id: 'tail' },
  };
  const rows = {
    directionRows: [jeep],
    // Driving east, the right is the south.
    hotspotRows: [
      ...ends,
      besideBox('right', 0.015, -12),
      besideBox('across', 0.02, 12),
      stop('passed', 0.005),
    ],
    linkRows: [],
  };
  const { add, other } = planBeside(rows);
  assert.deepEqual(
    add.map((a) => [a.variantId, a.stopId]),
    [['jeep', 'right']],
  );
  assert.deepEqual(other, ['jeep: stops at passed but is not linked']);
  // The way back, west, has the north box on its right.
  const back = planBeside({
    ...rows,
    directionRows: [
      { ...jeep, reversed: true, shape: { ...LINE, coordinates: [...LINE.coordinates].reverse() } },
    ],
  });
  assert.deepEqual(
    back.add.map((a) => a.stopId),
    ['across'],
  );
  const { apply } = besideSql(add);
  assert.match(apply, /the beside relink: adds 1 links/);
  assert.match(apply, /ADR 0013/);
});

test('a station the line only runs beside is the beside relink’s, never the station relink’s', () => {
  const ends = [
    { ...stop('head', 0), kind: 'terminal' },
    { ...stop('tail', 0.03), kind: 'terminal' },
  ];
  const jeep = {
    ...direction('jeep', 'jeepney'),
    reversed: false,
    route: { id: 'r-jeep', mode: 'jeepney', head_stop_id: 'head', tail_stop_id: 'tail' },
  };
  const rows = {
    directionRows: [jeep],
    // An LRT-1 station 12 m south of the eastward line, its right: beside it, not passed.
    hotspotRows: [...ends, { ...besideBox('station', 0.015, -12), line: 'LRT-1' }],
    linkRows: [],
  };
  assert.deepEqual(planRelink(rows).add, []);
  assert.deepEqual(planRelink(rows).other, ['jeep: stops at station but is not linked']);
  assert.deepEqual(
    planBeside(rows).add.map((a) => a.stopId),
    ['station'],
  );
});
