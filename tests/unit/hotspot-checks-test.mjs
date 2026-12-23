// What the studio's hotspot panel works out from its form
// (src/features/studio/panels/hotspot-checks.ts): the routes grouped under
// their names, the informal names offered, a terminal's ticks, and why a
// save is refused before anything is written.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/hotspot-checks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  directionWords,
  lostWords,
  skippedWords,
  unclearWords,
  unusedWords,
} from '../../src/features/studio/panels/bound-words.ts';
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

test("a bound's words: the directions by mode and ends, one or many, and a box with no name yet", () => {
  assert.equal(directionWords(ridden()), 'Jeepney · Lagro to Philcoa');
  assert.equal(directionWords(ridden({ reversed: true })), 'Jeepney · Philcoa to Lagro');
  assert.equal(skippedWords(3), 'Skipped, going the other way · 3');
  assert.equal(lostWords(3, 'Lagro'), '3 directions will no longer stop at Lagro.');
  assert.equal(lostWords(1, 'Lagro'), '1 direction will no longer stop at Lagro.');
  assert.equal(lostWords(1, '  '), '1 direction will no longer stop at this hintuan.');
  assert.equal(unusedWords('Eastbound'), 'No saved route goes Eastbound past this box.');
  assert.equal(
    unclearWords(ridden()),
    'Kept: Jeepney · Lagro to Philcoa. The road runs across this bound, so the way is unclear.',
  );
});
