// The studio's Start and End flags on a route being drawn (src/features/studio/drawing/drawing-ends.ts):
// where each stands and what it is named, the likely names an OSM start gives
// (osm-routes/osm-likely-ends.ts), and the numbers the places to check share between the map
// and the hint (osm-routes/check-spots.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/drawing-end-flags-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { drawingEnds, endNames } from '../../src/features/studio/drawing/drawing-ends.ts';
import { numberedSpots } from '../../src/features/studio/osm-routes/check-spots.ts';
import { NEAR_END_M, osmLikelyEnds } from '../../src/features/studio/osm-routes/osm-likely-ends.ts';
import { splitAtTurnaround } from '../../src/features/studio/osm-routes/seed-points.ts';

/** A point `m` metres east (and `n` north) of a start, near Philcoa. */
const at = (m, n = 0) => [121.05 + m / 107_700, 14.65 + n / 110_600];

const LINE = [at(0), at(500), at(1000)];
const LIKELY = { start: 'Cubao', end: 'Bagumbayan', startNote: 'Likely start.' };
const NO_NAMES = { start: '', end: '', startNote: null };
const hotspot = (name, point) => ({
  name,
  informal: null,
  point: { type: 'Point', coordinates: point },
});
/** A route's ends in travel order: from Philcoa, near the line's first point, to UP Ikot. */
const PHILCOA_TO_IKOT = { start: hotspot('Philcoa', at(-50)), end: hotspot('UP Ikot', at(1050)) };
/** The return trip of that route: from UP Ikot back to Philcoa. */
const IKOT_TO_PHILCOA = { start: PHILCOA_TO_IKOT.end, end: PHILCOA_TO_IKOT.start };

test('the names: the route’s own ends win over likely ones, with no note', () => {
  assert.deepEqual(endNames(PHILCOA_TO_IKOT, LIKELY), {
    start: 'Philcoa',
    end: 'UP Ikot',
    startNote: null,
  });
  assert.deepEqual(endNames(null, LIKELY), LIKELY);
  assert.deepEqual(endNames(null, null), NO_NAMES);
});

test('no line, no flags', () => {
  assert.deepEqual(drawingEnds([], null, LIKELY), { start: null, end: null });
});

test('a line by hand: Start on its first point, End on its last, neither named', () => {
  const { start, end } = drawingEnds(LINE, null, NO_NAMES);
  assert.deepEqual(start, { at: LINE[0], name: '', note: null });
  assert.deepEqual(end, { at: LINE[2], name: '', note: null });
});

test('a line from OSM: the likely names, the note on Start alone', () => {
  const { start, end } = drawingEnds(LINE, null, LIKELY);
  assert.deepEqual(start, { at: LINE[0], name: 'Cubao', note: 'Likely start.' });
  assert.deepEqual(end, { at: LINE[2], name: 'Bagumbayan', note: null });
});

test('a route’s own ends, drawn the way it runs: Start on the first point', () => {
  const { start, end } = drawingEnds(LINE, PHILCOA_TO_IKOT, endNames(PHILCOA_TO_IKOT, null));
  assert.deepEqual(start, { at: LINE[0], name: 'Philcoa', note: null });
  assert.deepEqual(end, { at: LINE[2], name: 'UP Ikot', note: null });
});

test('a line drawn from the far end: the save runs it the other way, and so do the flags', () => {
  const { start, end } = drawingEnds(LINE, IKOT_TO_PHILCOA, endNames(IKOT_TO_PHILCOA, null));
  assert.deepEqual(start, { at: LINE[2], name: 'UP Ikot', note: null });
  assert.deepEqual(end, { at: LINE[0], name: 'Philcoa', note: null });
});

test('a return trip drawn from its own start, the route’s tail: Start on the first point', () => {
  const back = [...LINE].reverse();
  const { start, end } = drawingEnds(back, IKOT_TO_PHILCOA, endNames(IKOT_TO_PHILCOA, null));
  assert.deepEqual([start?.at, start?.name], [back[0], 'UP Ikot']);
  assert.deepEqual([end?.at, end?.name], [back[2], 'Philcoa']);
});

test('one point, or a line that closes on its first: Start alone', () => {
  assert.equal(drawingEnds([at(0)], null, LIKELY).end, null);
  assert.equal(drawingEnds([at(0), at(500), at(0)], null, LIKELY).end, null);
  assert.equal(drawingEnds([at(0), at(500), at(0)], PHILCOA_TO_IKOT, NO_NAMES).end, null);
  assert.equal(drawingEnds([at(0)], null, LIKELY).start?.name, 'Cubao');
});

const stop = (name, point) => ({ role: 'stop', point, name });
const ROUTE = {
  from: 'Philcoa',
  to: 'SM North',
  line: [at(0), at(2000), at(4000)],
  stops: [stop('Philcoa Terminal', at(10)), stop('Mid', at(2000)), stop('SM North EDSA', at(3990))],
};

test('OSM’s likely ends: its first and last stop, the note saying so', () => {
  assert.deepEqual(osmLikelyEnds(ROUTE), {
    start: 'Philcoa Terminal',
    end: 'SM North EDSA',
    startNote: 'Likely start, from OSM’s first stop. You choose A on the points list.',
  });
});

test('with no stops named: the relation’s From and To', () => {
  const ends = osmLikelyEnds({ ...ROUTE, stops: [stop('', at(0))] });
  assert.equal(ends.start, 'Philcoa');
  assert.equal(ends.end, 'SM North');
  assert.equal(
    ends.startNote,
    'Likely start, from the OSM route. You choose A on the points list.',
  );
});

test('a half of a route that goes out and back: its turnaround named by the stop nearest it', () => {
  const route = {
    from: 'Home',
    to: 'Far',
    line: [at(0), at(1000), at(2000), at(1000, 20), at(0, 20)],
    gaps: [],
    stops: [
      stop('Home Stop', at(0)),
      stop('Far Stop', at(2000 + NEAR_END_M / 2)),
      stop('Back', at(0, 20)),
    ],
  };
  const [out, back] = splitAtTurnaround(route, 2);
  assert.deepEqual(
    [osmLikelyEnds(route, out).start, osmLikelyEnds(route, out).end],
    ['Home Stop', 'Far Stop'],
  );
  assert.deepEqual(
    [osmLikelyEnds(route, back).start, osmLikelyEnds(route, back).end],
    ['Far Stop', 'Back'],
  );
  const noStopNear = { ...route, stops: [stop('Home Stop', at(0))] };
  assert.equal(osmLikelyEnds(noStopNear, out).end, 'Far');
  assert.equal(osmLikelyEnds(noStopNear, back).start, 'Far');
});

test('the way back with no stop named: from the relation’s To back to its From, not To twice', () => {
  const route = {
    from: 'Home',
    to: 'Far',
    line: [at(0), at(1000), at(2000), at(1000, 20), at(0, 20)],
    gaps: [],
    stops: [],
  };
  const [out, back] = splitAtTurnaround(route, 2);
  assert.deepEqual(
    [osmLikelyEnds(route, out).start, osmLikelyEnds(route, out).end],
    ['Home', 'Far'],
  );
  assert.deepEqual(
    [osmLikelyEnds(route, back).start, osmLikelyEnds(route, back).end],
    ['Far', 'Home'],
  );
  assert.deepEqual([osmLikelyEnds(route).start, osmLikelyEnds(route).end], ['Home', 'Far']);
});

test('the places to check numbered from 1 in the order given, each with a stable key', () => {
  const spots = [
    { kind: 'gap', at: at(100), metres: 80 },
    { kind: 'stray', at: at(900), metres: 40 },
  ];
  const numbered = numberedSpots(spots);
  assert.deepEqual(
    numbered.map(({ number, key }) => [number, key]),
    [
      [1, `gap-${at(100).join(',')}`],
      [2, `stray-${at(900).join(',')}`],
    ],
  );
  assert.deepEqual(numbered[1].at, spots[1].at);
  assert.deepEqual(numberedSpots([]), []);
});
