// What the studio's hotspot panel works out from its form
// (src/features/studio/panels/hotspot-checks.ts): the routes grouped under
// their names, the informal names offered, a terminal's ticks, and why a
// save is refused before anything is written.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/hotspot-checks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  boundStatus,
  directionWords,
  lostWords,
  ownEndWords,
  skippedWords,
  unclearWords,
  unusedWords,
} from '../../src/features/studio/panels/bound-words.ts';
import {
  fromMiddle,
  movedBy,
  refusedAt,
  stationWarnings,
} from '../../src/features/studio/drawing/entry-point-checks.ts';
import {
  countWords,
  entryPointName,
  nearWords,
  placeWords,
} from '../../src/features/studio/drawing/entry-point-words.ts';
import {
  groupBySignboard,
  hotspotRefusal,
  knownInformalNames,
  newPlaceRefusal,
  tickedDirections,
  ticksAtOpening,
} from '../../src/features/studio/panels/hotspot-checks.ts';

let n = 0;
/** A box at [lng, 14.7], shaped like the stop rows. */
const box = (name, lng, kind = 'hintuan', informal = null) => ({
  id: `s${n++}`,
  kind,
  name,
  informal,
  aliases: [],
  point: { type: 'Point', coordinates: [lng, 14.7] },
});
const direction = (id, routeId, routeName, name) => ({
  id,
  routeId,
  name,
  route: routeName === undefined ? undefined : { name: routeName },
});
const SQUARE = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const BOWTIE = [
  [0, 0],
  [1, 1],
  [1, 0],
  [0, 1],
];

test('directions grouped under their route, the routes in name order, unnamed ones so marked', () => {
  const groups = groupBySignboard([
    direction('a1', 'r1', 'Tala', 'Tala → Fairview'),
    direction('b1', 'r2', 'Bestlink', 'Bestlink → Tala'),
    direction('a2', 'r1', 'Tala', 'Fairview → Tala'),
    direction('c1', 'r3', undefined, 'Somewhere'),
  ]);
  assert.deepEqual(
    groups.map((g) => [g.signboard, g.directions.map((v) => v.id)]),
    [
      ['(unnamed)', ['c1']],
      ['Bestlink', ['b1']],
      ['Tala', ['a1', 'a2']],
    ],
  );
});

test('two routes with the same name stay two groups, each with its own route id (the lists key by it)', () => {
  const groups = groupBySignboard([
    direction('a1', 'r1', 'Novaliches – Philcoa', 'Novaliches → Philcoa'),
    direction('b1', 'r2', 'Novaliches – Philcoa', 'Novaliches → Philcoa'),
  ]);
  assert.deepEqual(
    groups.map((g) => [g.routeId, g.signboard, g.directions.map((v) => v.id)]),
    [
      ['r1', 'Novaliches – Philcoa', ['a1']],
      ['r2', 'Novaliches – Philcoa', ['b1']],
    ],
  );
});

test('the informal names in use: each once whatever its case, in order, the box itself left out', () => {
  const me = box('SM Fairview Ilalim', 121.0, 'hintuan', 'SM Fairview');
  const names = knownInformalNames(
    [me, box('Tala Ilalim', 121.1, 'hintuan', 'Tala'), box('TALA Taas', 121.2, 'hintuan', 'tala')],
    me.id,
  );
  assert.equal(names.length, 1);
  assert.equal(names[0].toLowerCase(), 'tala');
  assert.deepEqual(knownInformalNames([], undefined), []);
});

test("a terminal's ticks: the pre-ticks, with the owner's ticks and unticks over them", () => {
  assert.deepEqual([...tickedDirections(null, new Map())], []);
  assert.deepEqual(
    [
      ...tickedDirections(
        new Set(['a', 'b']),
        new Map([
          ['b', false],
          ['c', true],
        ]),
      ),
    ].sort(),
    ['a', 'c'],
  );
});

test('the ticks a panel opens with: pre-ticked for a new terminal and for a saved one that links nothing', () => {
  // null is "pre-tick the directions that start in the outline, once the lines are read".
  const tala = box('Tala', 121.0, 'terminal');
  assert.equal(ticksAtOpening('terminal', null, []), null);
  assert.equal(ticksAtOpening('terminal', tala, []), null);
  assert.deepEqual([...(ticksAtOpening('terminal', tala, ['a', 'b']) ?? [])], ['a', 'b']);
  // A saved hintuan links by its outline, never by a tick: it opens as it was saved.
  const ilalim = box('Tala Ilalim', 121.1);
  assert.deepEqual([...(ticksAtOpening('hintuan', ilalim, []) ?? ['pre-ticked'])], []);
});

test('an outline whose sides cross is refused', () => {
  const form = { hotspots: [], hotspotId: null };
  assert.match(hotspotRefusal({ ...form, ring: BOWTIE }), /cross each other/);
  assert.equal(hotspotRefusal({ ...form, ring: SQUARE }), null);
});

test('a second terminal at a place is saved: a place may have many', () => {
  // Cubao Mercury stands; the EJeep Cubao Terminal joins it under the same informal name.
  const mercury = box('Cubao Mercury', 121.053, 'terminal', 'Cubao');
  const hotspots = [mercury, box('Cubao Ilalim', 121.052, 'hintuan', 'Cubao')];
  assert.equal(hotspotRefusal({ ring: SQUARE, hotspots, hotspotId: null }), null);
  // The terminal itself, saved again, goes ahead as before.
  assert.equal(hotspotRefusal({ ring: SQUARE, hotspots, hotspotId: mercury.id }), null);
});

test("the route's new-place form takes a terminal at a place that stands, not a hintuan", () => {
  const hotspots = [box('Cubao Mercury', 121.053, 'terminal', 'Cubao')];
  const ejeep = { name: 'EJeep Cubao Terminal', informal: 'Cubao' };
  assert.equal(newPlaceRefusal(hotspots, { ...ejeep, kind: 'terminal' }), null);
  assert.match(
    newPlaceRefusal(hotspots, { ...ejeep, kind: 'hintuan' }),
    /^Cubao is already a place: pick it from the list/,
  );
  // A name of its own is no place yet, whatever its kind.
  const ilalim = { name: 'Aurora Ilalim', informal: '', kind: 'hintuan' };
  assert.equal(newPlaceRefusal(hotspots, ilalim), null);
});

// ---------------------------------------------------------------- what the panel says of a box's bound (Figma 5422:3363)

/** A direction with its route's mode and the names of its two ends. */
const ridden = (over = {}) => ({
  id: 'd',
  routeId: 'r',
  name: null,
  reversed: false,
  route: {
    name: 'Lagro – Philcoa',
    mode: 'jeepney',
    headTerminal: 'Lagro',
    tailTerminal: 'Philcoa',
  },
  ...over,
});

test("a bound's words: the directions by mode, ends and via, one or many, and a box with no name yet", () => {
  assert.equal(directionWords(ridden()), 'Jeepney · Lagro to Philcoa');
  assert.equal(directionWords(ridden({ reversed: true })), 'Jeepney · Philcoa to Lagro');
  const via = ridden({
    route: { ...ridden().route, name: 'Lagro – Philcoa via Regalado', via: 'Regalado' },
  });
  assert.equal(directionWords(via), 'Jeepney · Lagro to Philcoa via Regalado');
  const ikot = ridden({
    name: 'UP Ikot',
    route: { name: 'UP Ikot', mode: 'jeepney', isLoop: true },
  });
  assert.equal(directionWords(ikot), 'Jeepney · UP Ikot');
  assert.equal(skippedWords(3), 'Skipped, going the other way · 3');
  assert.equal(lostWords(3, 'Lagro'), "With this bound, 3 directions don't stop at Lagro.");
  assert.equal(lostWords(1, 'Lagro'), "With this bound, 1 direction doesn't stop at Lagro.");
  assert.equal(lostWords(1, '  '), "With this bound, 1 direction doesn't stop at this hintuan.");
  assert.equal(unusedWords('Eastbound'), 'No saved route goes Eastbound past this box.');
  assert.equal(unclearWords(2), 'Which way these go past this box is unclear, so they still stop.');
  assert.equal(
    unclearWords(1),
    'Which way this one goes past this box is unclear, so it still stops.',
  );
  assert.equal(ownEndWords(2), 'These start or end here, so they still stop.');
  assert.equal(ownEndWords(1), 'This one starts or ends here, so it still stops.');
});

test('what a bound does is read out in counts, with no name in it, and nothing before it is known', () => {
  const preview = { skipped: [], lost: [], unclear: [], ownEnds: [], isUnused: false };
  const of = (n) => Array.from({ length: n }, () => ridden());
  assert.equal(boundStatus(null, null), '');
  assert.equal(boundStatus('Northbound', null), '');
  assert.equal(boundStatus('Northbound', preview), '0 skipped');
  assert.equal(
    boundStatus('Northbound', {
      ...preview,
      skipped: of(3),
      lost: of(2),
      unclear: of(1),
      ownEnds: of(1),
    }),
    '3 skipped · 2 with no stop here · 1 unclear · 1 starting or ending here',
  );
  assert.equal(
    boundStatus('Northbound', { ...preview, isUnused: true }),
    'No saved route goes Northbound past this box.',
  );
  assert.equal(
    boundStatus('Northbound', { ...preview, skipped: of(1), isUnused: true }),
    '1 skipped · No saved route goes Northbound past this box.',
  );
});

// ------------------------------------------------------------- entry points
const MIDDLE = [121.05, 14.65];
/** A station's box, 80 m by 40 round MIDDLE. */
const STATION = [
  movedBy(MIDDLE, -40, -20),
  movedBy(MIDDLE, 40, -20),
  movedBy(MIDDLE, 40, 20),
  movedBy(MIDDLE, -40, 20),
];
/** The station's warnings for entry points at [bound, metres east, metres north] of its middle. */
const warned = (line, ...points) => {
  const drawn = points.map(([bound, east, north], i) => ({
    id: String(i),
    bound,
    at: movedBy(MIDDLE, east, north),
  }));
  const { byId, missing, count } = stationWarnings(
    { line, points: drawn, opened: [], isSaid: false },
    STATION,
  );
  return { each: [...byId.values()].map(({ far, near }) => [far, near]), missing, count };
};

test('where an entry point stands: metres from the middle, one of eight ways', () => {
  const words = (east, north) => placeWords(fromMiddle(movedBy(MIDDLE, east, north), STATION));
  assert.equal(words(48, 0), '48 m east of the middle');
  assert.equal(words(0, 12), '12 m north of the middle');
  assert.equal(words(-30, -30), '42 m south-west of the middle');
  assert.equal(words(-30, 1), '30 m west of the middle');
  assert.equal(words(20, -20), '28 m south-east of the middle');
  assert.equal(words(0.2, 0), 'At the middle');
  assert.equal(
    entryPointName('Both', fromMiddle(MIDDLE, STATION)),
    'Both ways entry point, at the middle',
  );
});

test('an entry point is asked about past 150 m of the box’s edge, and refused past 400', () => {
  const south = ['Southbound', -40, 0];
  assert.deepEqual(warned('MRT-3', ['Northbound', 189, 0], south).each[0], [null, null]);
  assert.deepEqual(warned('MRT-3', ['Northbound', 220, 0], south).each[0], [180, null]);
  const spot = (east) => movedBy(MIDDLE, east, 0);
  assert.equal(refusedAt(spot(439), STATION), null);
  assert.equal(refusedAt(spot(499.6), STATION), 460);
  // Never the limit itself, which the refusal names as near enough.
  assert.equal(refusedAt(spot(440.2), STATION), 401);
  // One left beyond by a box made smaller may come nearer, never go further.
  assert.equal(refusedAt(spot(490), STATION, spot(500)), null);
  assert.equal(refusedAt(spot(509.6), STATION, spot(500)), 470);
});

test('two of one bound within 5 m warn once, on the later; of two bounds, never', () => {
  const [north, near] = [
    ['Northbound', 48, 0],
    ['Northbound', 51, 0],
  ];
  assert.deepEqual(warned('MRT-3', north, near, ['Southbound', 48, 0]).each, [
    [null, null],
    [null, 3],
    [null, null],
  ]);
  assert.equal(warned('MRT-3', north, ['Northbound', 54, 0], ['Both', 48, 0]).count, 0);
});

test('two on one spot are said to be there, not 0 m away', () => {
  const { each } = warned('MRT-3', ['Both', 48, 0], ['Both', 48.2, 0]);
  assert.deepEqual(each[1], [null, 0]);
  assert.equal(
    nearWords('Both', 0),
    'Another entry point for both ways is at the same spot. Delete one.',
  );
  assert.equal(
    nearWords('Northbound', 0),
    'Another Northbound entry point is at the same spot. Delete one, or set one to Both ways.',
  );
  assert.equal(nearWords('Both', 3), 'Another entry point for both ways is 3 m away. Delete one.');
});

test('a bound with no entrance is warned of; both ways serves each, and none yet says nothing', () => {
  assert.deepEqual(warned('MRT-3', ['Northbound', 0, 0]).missing, ['Southbound']);
  assert.deepEqual(warned('LRT-2', ['Eastbound', 0, 0]).missing, ['Westbound']);
  assert.deepEqual(warned('LRT-1', ['Northbound', 0, 0], ['Both', 20, 0]).missing, []);
  assert.equal(warned('PRFS', ['Both', 0, 0]).count, 0);
  assert.equal(warned('MRT-3').count, 0);
  assert.equal(
    countWords(1, warned('MRT-3', ['Northbound', 220, 0]).count),
    '1 entry point, 2 warnings',
  );
});
