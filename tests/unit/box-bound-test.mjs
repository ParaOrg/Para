// A box may say its bound, and a direction going the other way does not stop there (ADR 0021):
// travel is judged along the box's own axis, over 40 m, then 120 m, then the whole direction, and
// a box it stays unclear at is a stop (src/features/routes/geo/box-bound.ts, model/bound-rule.ts).
// Both sides of the studio's save ask it: the route's (hintuansAlong) and the box's (linksThrough).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/box-bound-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { passIndex } from '../../src/features/routes/geo/pass.ts';
import { wayAtBox } from '../../src/features/routes/model/bound-rule.ts';
import { directionEndBoxes } from '../../src/features/routes/model/end-boxes.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { rideLengthM } from '../../src/features/routes/model/one-ride-passes.ts';
import { rideCut, rideSpan } from '../../src/features/routes/model/ride.ts';
import { otherStopsM } from '../../src/features/routes/model/row-run.ts';
import { skipsBox, withDirections } from '../../src/features/routes/model/skips-box.ts';
import { besideStops, hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { tripTimeline } from '../../src/features/routes/model/trip-timeline.ts';
import { linksThrough, terminalLinks } from '../../src/features/studio/data/hotspots-geometry.ts';
import { drawnTimeline } from '../../src/features/studio/panels/drawn-timeline.ts';

const M = 1 / 111_320;
const LAT = 14.65;
/** A point `east` and `north` metres from the middle of the test's ground. */
const at = (east, north) => [
  121 + (east * M) / Math.cos((LAT * Math.PI) / 180),
  Number((LAT + north * M).toFixed(9)),
];
/** A line through these points, with a point every 20 m, as a snapped road has. */
const road = (...corners) =>
  corners.flatMap(([east, north], i) => {
    if (i === 0) return [at(east, north)];
    const [e0, n0] = corners[i - 1];
    const steps = Math.ceil(Math.hypot(east - e0, north - n0) / 20);
    return Array.from({ length: steps }, (_, k) =>
      at(e0 + ((east - e0) * (k + 1)) / steps, n0 + ((north - n0) * (k + 1)) / steps),
    );
  });

/** A square box `size` metres wide round a point. */
const box = (id, [east, north], { bound, size = 16, kind = 'hintuan', informal = null } = {}) => {
  const h = size / 2;
  const ring = [at(east - h, north - h), at(east + h, north - h), at(east + h, north + h)];
  ring.push(at(east - h, north + h));
  return {
    id,
    name: id,
    informal,
    kind,
    point: { type: 'Point', coordinates: at(east, north) },
    area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
    line: null,
    ...(bound ? { bound } : {}),
  };
};

const BOUNDS = ['Northbound', 'Southbound', 'Eastbound', 'Westbound'];
const START = box('start', [0, 0], { kind: 'terminal' });

/**
 * Where a jeep along `line`, from START to `end`, stops at `stop`: its index on the line, or null.
 * Asked of both sides of the save, which must agree.
 */
function stopsAt(line, stop, { end, others = [], isReversed = false } = {}) {
  const last = box('end', [0, 0], { kind: 'terminal' });
  last.point.coordinates = isReversed ? line[0] : line.at(-1);
  const tail = end ?? last;
  const hotspots = [START, tail, stop, ...others].filter((h, i, all) => all.indexOf(h) === i);
  const route = { mode: 'jeepney', headHotspotId: START.id, tailHotspotId: tail.id };
  const ends = { from: START, to: tail };
  const mine = hintuansAlong(line, hotspots, route, ends).find((a) => a.hotspot.id === stop.id);
  const direction = { id: 'd', reversed: false, route, shape: { coordinates: line } };
  const asked = { box: stop, hotspots };
  const [link] = linksThrough(hotspotRing(stop), [direction], null, asked, stop.bound);
  assert.equal(link?.sequence, mine?.index, 'the box and the route link the same way');
  return mine?.index ?? null;
}
/** The bounds a box may say and still be a stop of this line. */
const stoppingBounds = (line, where, opts) =>
  BOUNDS.filter((bound) => stopsAt(line, box('stop', where, { bound }), opts) !== null);

test('a box with no bound is a stop whichever way the line goes', () => {
  const north = road([0, 0], [0, 1000]);
  assert.notEqual(stopsAt(north, box('stop', [0, 500])), null);
  assert.notEqual(stopsAt([...north].reverse(), box('stop', [0, 500])), null);
});

test('a straight road: the box going its way is a stop, the one bound the other way is not', () => {
  assert.deepEqual(stoppingBounds(road([0, 0], [0, 1000]), [0, 500]), [
    'Northbound',
    'Eastbound',
    'Westbound',
  ]);
  assert.deepEqual(stoppingBounds(road([0, 0], [-1000, 0]), [-500, 0]), [
    'Northbound',
    'Southbound',
    'Westbound',
  ]);
});

test('a road between two compass points goes both: north-east is Northbound and Eastbound', () => {
  assert.deepEqual(stoppingBounds(road([0, 0], [700, 700]), [350, 350]), [
    'Northbound',
    'Eastbound',
  ]);
  // East-north-east, 20° off east: still northbound to a Northbound box.
  const [e, n] = [Math.cos(Math.PI / 9) * 1000, Math.sin(Math.PI / 9) * 1000];
  assert.deepEqual(stoppingBounds(road([0, 0], [e, n]), [e / 2, n / 2]), [
    'Northbound',
    'Eastbound',
  ]);
});

test('the road at the box decides, not where the route goes: a bend back south on the way north', () => {
  const line = road([0, 0], [0, 600], [300, 600], [300, 300], [600, 300], [600, 2000]);
  assert.ok(!stoppingBounds(line, [300, 450]).includes('Northbound'));
  assert.ok(stoppingBounds(line, [300, 450]).includes('Southbound'));
});

test('a line that turns corners inside a long box stops when any part of the pass goes its way', () => {
  // Pasig Palengke, SPED on Ligaya → SPED: in going 110°, on at 20°, and out the last 200 m at 290°.
  const turn = (deg, metres, [e, n]) => [
    e + metres * Math.sin((deg * Math.PI) / 180),
    n + metres * Math.cos((deg * Math.PI) / 180),
  ];
  const corner = turn(110, 700, [0, 0]);
  const next = turn(20, 160, corner);
  const line = road([0, 0], corner, next, turn(290, 1500, next));
  const palengke = (bound) => box('stop', [corner[0] - 80, corner[1] + 100], { bound, size: 330 });
  assert.notEqual(stopsAt(line, palengke('Westbound')), null, 'the way it leaves');
  assert.notEqual(stopsAt(line, palengke('Eastbound')), null, 'the way it comes in');
  // Passing the same box straight through, it goes one way alone.
  const through = road([0, 0], turn(110, 1500, [0, 0]));
  assert.equal(stopsAt(through, palengke('Westbound')), null);
});

test('a road square across the bound is read over more of the road, then over the whole direction', () => {
  // A 50 m jog east on a road going north: 40 m says nothing of north, 120 m does.
  const jog = road([0, 0], [0, 500], [50, 500], [50, 400]);
  assert.ok(stoppingBounds(jog, [25, 500]).includes('Southbound'), 'the 120 m decide');
  // EDSA by Balintawak runs due east for a kilometre and more; Monumento to PITX is Southbound.
  const edsa = road([0, 0], [1500, 0], [1500, -6000]);
  assert.deepEqual(stoppingBounds(edsa, [750, 0]), ['Southbound', 'Eastbound']);
  const back = [...edsa].reverse();
  assert.deepEqual(
    BOUNDS.filter((bound) => {
      const stop = box('stop', [750, 0], { bound });
      const far = box('far', [1500, -6000], { kind: 'terminal' });
      const hotspots = [START, far, stop];
      return hintuansAlong(back, hotspots, { mode: 'bus' }, { from: far, to: START }).length === 1;
    }),
    ['Northbound', 'Westbound'],
  );
});

test('still unclear, it stays a stop: a road and a route both square across the bound', () => {
  const east = road([0, 0], [1000, 0]);
  assert.ok(stoppingBounds(east, [500, 0]).includes('Northbound'));
  assert.ok(stoppingBounds(east, [500, 0]).includes('Southbound'));
  // With no ends known, nothing says which way the line is ridden.
  const north = road([0, 0], [0, 1000]);
  const stop = box('stop', [0, 500], { bound: 'Southbound' });
  assert.equal(hintuansAlong(north, [stop], { mode: 'jeepney' }, undefined).length, 1);
});

test('a line that passes twice stops at the pass going the box’s way, and is listed there', () => {
  // Out past the box to the north, round, and back south past it on its way west.
  const line = road([0, 0], [0, 1000], [8, 1000], [8, 100], [-900, 100]);
  const north = stopsAt(line, box('stop', [4, 500], { bound: 'Northbound' }));
  const south = stopsAt(line, box('stop', [4, 500], { bound: 'Southbound' }));
  assert.equal(north, stopsAt(line, box('stop', [4, 500])), 'the first pass, as with no bound');
  assert.ok(south > north + 20, `the way back, at ${south}, not the way out, at ${north}`);
});

test('a line that turns back at the box rides both ways there, so it stops for either', () => {
  const line = road([0, 0], [0, 500], [3, 500], [3, -900]);
  const both = stoppingBounds(line, [1, 495]);
  assert.ok(both.includes('Northbound') && both.includes('Southbound'));
});

test('a line drawn from the far end is read the way it is ridden', () => {
  const drawn = road([0, 1000], [0, 0]);
  const bounds = stoppingBounds(drawn, [0, 500], { isReversed: true });
  assert.ok(bounds.includes('Northbound') && !bounds.includes('Southbound'));
});

test('a direction’s own start and end are stops whichever bound they say', () => {
  const line = road([0, 0], [0, 1000]);
  const end = box('stop', [0, 990], { bound: 'Southbound' });
  assert.notEqual(stopsAt(line, end, { end }), null);
  assert.equal(stopsAt(line, end), null, 'another route going north past it');
  // Pasay Road → MCU leaves its own box going south, and comes back past it north: it starts there all the same.
  const back = road([0, 0], [0, -400], [6, -400], [6, 900]);
  const start = { ...START, bound: 'Northbound' };
  const ends = { from: start, to: box('end', [6, 900], { kind: 'terminal' }) };
  const own = { ...start, kind: 'hintuan' };
  assert.equal(hintuansAlong(back, [own], { mode: 'jeepney' }, ends)[0].index, 0);
});

test('a loop goes the way it was drawn, has no whole direction, and a terminal on it follows the rule', () => {
  const ring = road([0, 0], [0, 400], [400, 400], [400, 0], [0, 0]);
  const loop = { mode: 'jeepney', isLoop: true };
  const stops = (where, bound) =>
    hintuansAlong(ring, [box('stop', where, { bound })], loop, undefined).length;
  assert.equal(stops([0, 200], 'Northbound'), 1);
  assert.equal(stops([0, 200], 'Southbound'), 0);
  assert.equal(stops([200, 400], 'Northbound'), 1, 'across the bound: kept');
  assert.equal(stops([200, 400], 'Southbound'), 1, 'across the bound: kept');
  const direction = { id: 'ikot', reversed: false, route: loop, shape: { coordinates: ring } };
  const terminal = hotspotRing(box('t', [400, 200], { kind: 'terminal' }));
  assert.equal(terminalLinks(terminal, [], [direction], 'Southbound').length, 1);
  assert.equal(terminalLinks(terminal, [], [direction], 'Northbound').length, 0);
});

test('a terminal’s ticked routes stay ticked, whichever bound it says', () => {
  const line = road([0, 0], [0, 1000]);
  const route = { mode: 'jeepney', headHotspotId: 'a', tailHotspotId: 'b' };
  const direction = { id: 'd', reversed: false, route, shape: { coordinates: line } };
  const ring = hotspotRing(box('t', [0, 500], { kind: 'terminal' }));
  assert.equal(terminalLinks(ring, ['d'], [direction], 'Southbound').length, 1);
});

test('beside the line too: a box bound the other way is neither passed nor beside', () => {
  const north = road([0, 0], [0, 1000]);
  assert.notEqual(stopsAt(north, box('stop', [20, 500], { bound: 'Northbound' })), null);
  assert.equal(stopsAt(north, box('stop', [20, 500], { bound: 'Southbound' })), null);
  // Round a bend the line passes the box going south overall there; its nearest point is not asked again.
  const bend = road([0, 0], [0, 400], [120, 280], [120, -900]);
  const stop = box('stop', [66, 340], { bound: 'Northbound', size: 60 });
  assert.equal(stopsAt(bend, stop), null);
});

test('a skipped box does not count as its place passed: the place’s box beside the line is the stop', () => {
  const north = road([0, 0], [0, 1000]);
  const across = box('across', [-10, 500], { bound: 'Southbound', informal: 'Lagro' });
  const near = box('near', [20, 500], { informal: 'Lagro' });
  assert.equal(stopsAt(north, across, { others: [near] }), null);
  assert.notEqual(stopsAt(north, near, { others: [across] }), null);
  // With no bound on the box it passes, the place is passed there and the one beside adds nothing.
  const plain = box('across', [-10, 500], { informal: 'Lagro' });
  assert.equal(stopsAt(north, near, { others: [plain] }), null);
  // The publish, which asks what the thinned line passes, finds the same.
  const end = box('end', [0, 1000], { kind: 'terminal' });
  const ends = { from: START, to: end };
  const found = besideStops(north, [across, near], { mode: 'jeepney' }, ends, [
    north[0],
    north.at(-1),
  ]);
  assert.deepEqual(
    found.map((b) => b.hotspot.id),
    ['near'],
  );
});

// The readers walk the line, not the links, so they ask the links whether a bounded box is a stop
// (model/skips-box.ts), and the line at which of its passes: the ride's cut, where its ends sit,
// and the stops between two rows.

/** A jeep along `line`, from the box `start` to the box `end` unless `route` says otherwise. */
const jeep = (line, route = {}) => ({
  id: 'd',
  reversed: false,
  route: { mode: 'jeepney', headHotspotId: 'start', tailHotspotId: 'end', ...route },
  shape: { type: 'LineString', coordinates: line },
});
const linkTo = (hotspotId, directionId = 'd') => ({ hotspotId, directionId, sequence: 0 });
const END = box('end', [0, 1000], { kind: 'terminal' });

test('only a box with a bound carries its directions, and only a direction it lacks skips it', () => {
  const plain = box('plain', [0, 300]);
  const south = box('south', [0, 500], { bound: 'Southbound' });
  const unbounded = [START, plain, END];
  assert.equal(withDirections(unbounded, [linkTo('plain')]), unbounded, 'the very same list');
  const v = jeep(road([0, 0], [0, 1000]));
  const [samePlain, linked] = withDirections([plain, south], [linkTo('south'), linkTo('plain')]);
  assert.equal(samePlain, plain);
  assert.deepEqual(linked, { ...south, directionIds: ['d'] });
  assert.equal(skipsBox(linked, v), false);
  const [other] = withDirections([south], [linkTo('south', 'back')]);
  assert.equal(skipsBox(other, v), true);
  assert.equal(skipsBox(south, v), false, 'its links not read: a stop');
  const [own] = withDirections([{ ...south, id: 'start' }], []);
  assert.equal(skipsBox(own, v), false, 'the direction’s own start');
});

test('a ride is not cut at a box bound the other way, nor does it count as a stop on the way', () => {
  const v = jeep(road([0, 0], [0, 1000]));
  const boxes = [
    START,
    box('right', [0, 400], { informal: 'Lagro' }),
    box('wrong', [0, 460], { informal: 'Lagro', bound: 'Southbound' }),
    box('lone', [0, 700], { bound: 'Southbound' }),
    END,
  ];
  const skipping = withDirections(boxes, [linkTo('right')]);
  assert.equal(rideCut(v, boxes, 'right').endHotspotId, 'wrong', 'the place’s last box, unskipped');
  assert.equal(rideCut(v, skipping, 'right').endHotspotId, 'right');
  assert.ok(Math.abs(rideCut(v, skipping, 'right').metres - 400) < 2);
  assert.ok(rideCut(v, boxes, 'lone'));
  assert.equal(rideCut(v, skipping, 'lone'), null);
  const ride = v.shape.coordinates;
  assert.equal(otherStopsM(v, ride, boxes, 'x').length, 3);
  assert.equal(otherStopsM(v, ride, skipping, 'x').length, 1);
});

test('the Start sits on its place’s first box going the direction’s way', () => {
  const v = jeep(road([0, 0], [0, 1000]), { headHotspotId: 'head' });
  const head = box('head', [-300, 0], { kind: 'terminal', informal: 'Lagro' });
  const boxes = [
    head,
    box('wrong', [0, 100], { informal: 'Lagro', bound: 'Southbound' }),
    box('right', [0, 200], { informal: 'Lagro' }),
    END,
  ];
  const line = v.shape.coordinates;
  assert.equal(directionEndBoxes(v, boxes, line).headPass.hotspot.id, 'wrong');
  const skipping = withDirections(boxes, [linkTo('right')]);
  assert.equal(directionEndBoxes(v, skipping, line).headPass.hotspot.id, 'right');
});

test('a loop with no tip picked leaves from the first box it stops at', () => {
  const ring = road([0, 0], [0, 400], [400, 400], [400, 0], [0, 0]);
  const v = jeep(ring, { isLoop: true, headHotspotId: null, tailHotspotId: null });
  const boxes = [
    box('wrong', [0, 100], { bound: 'Southbound' }),
    box('first', [0, 300]),
    box('last', [400, 200]),
  ];
  const from = (hotspots) => rideSpan(v, hotspots, null, 'last').metres;
  assert.ok(Math.abs(from(boxes) - 900) < 4, `${from(boxes)}`);
  const skipping = withDirections(boxes, [linkTo('first'), linkTo('last')]);
  assert.ok(Math.abs(from(skipping) - 700) < 4, `${from(skipping)}`);
});

/** Out past a box at 500 m going north, round, and back south past it at 1508 m, on to 2000 m. */
const OUT_AND_BACK = road([0, 0], [0, 1000], [8, 1000], [8, 8]);

test('a ride to a box its line passes both ways ends at the pass going the box’s way, the fare’s metres with it', () => {
  const v = jeep(OUT_AND_BACK);
  const from = box('from', [0, 200]);
  const far = box('end', [8, 0], { kind: 'terminal' });
  const cutAt = (bound) => {
    const stop = box('stop', [4, 500], { bound });
    const hotspots = withDirections([START, from, stop, far], [linkTo('from'), linkTo('stop')]);
    const { metres } = rideCut(v, hotspots, 'stop');
    const listed = stopsAt(OUT_AND_BACK, stop, { end: far, others: [from] });
    const oneRide = rideLengthM(v, OUT_AND_BACK, hotspots[1], hotspots[2], false);
    if (bound) assert.ok(Math.abs(oneRide - (metres - 200)) < 2, `one ride of ${oneRide}`);
    assert.ok(Math.abs(rideSpan(v, hotspots, 'from', 'stop').metres - (metres - 200)) < 2);
    // The links list it at that same pass.
    assert.equal(listed * 20 > 1000, metres > 1000);
    return Math.round(metres / 10) * 10;
  };
  assert.equal(cutAt(undefined), 500);
  assert.equal(cutAt('Northbound'), 500);
  assert.equal(cutAt('Southbound'), 1510);
});

test('a terminal is judged by the way the line goes, since its links are an editor’s ticks', () => {
  const north = road([0, 0], [0, 1000]);
  const v = jeep(north, { headHotspotId: 'head' });
  const head = box('head', [0, 500], { kind: 'terminal' });
  const passed = (bound, links) => {
    const stop = box('interchange', [0, 200], { bound, kind: 'terminal' });
    const hotspots = withDirections([head, stop, END], links);
    return directionEndBoxes(v, hotspots, north).passes.some((p) => p.hotspot.id === stop.id);
  };
  assert.equal(passed('Northbound', []), true, 'going its way, though never ticked');
  assert.equal(passed('Southbound', []), false);
  assert.equal(passed('Eastbound', []), true, 'across the bound: kept');
  assert.equal(passed('Southbound', [linkTo('interchange')]), true, 'ticked, so it stops');
});

test('the save panel’s timeline of a line being drawn is the saved trip’s', () => {
  const v = jeep(road([0, 0], [0, 1000]), { headHotspotId: 'head' });
  const line = v.shape.coordinates;
  const head = box('head', [-300, 0], { kind: 'terminal', informal: 'Lagro' });
  const boxes = [
    head,
    box('before', [0, 60]),
    box('wrong', [0, 100], { informal: 'Lagro', bound: 'Southbound' }),
    box('between', [0, 150]),
    box('right', [0, 200], { informal: 'Lagro' }),
    END,
  ];
  const along = hintuansAlong(line, boxes, v.route, { from: head, to: END }).map((a) => a.hotspot);
  const links = along.map((s) => linkTo(s.id));
  const saved = tripTimeline(v, withDirections(boxes, links), along);
  const drawn = drawnTimeline([head, END], false, along, line, boxes, v.route);
  const ids = (rows) => rows.map((r) => r.id);
  assert.deepEqual(
    ids(saved.before),
    ['before', 'between'],
    'the Start is at the box going its way',
  );
  assert.deepEqual(ids(drawn.before), ids(saved.before));
  assert.deepEqual(ids(drawn.between), ids(saved.between));
});

test('the way a line goes past a box is read at the pass it stops at', () => {
  const north = road([0, 0], [0, 1000]);
  const wayOf = (line, bound) => {
    const ring = hotspotRing(box('stop', [0, 500]));
    const to = { ...box('end', [0, 0]), point: { type: 'Point', coordinates: line.at(-1) } };
    const ends = { from: START, to };
    return wayAtBox(line, ring, bound, passIndex(line, ring), { mode: 'jeepney' }, ends);
  };
  assert.deepEqual(
    BOUNDS.map((bound) => wayOf(north, bound)),
    ['its-way', 'other-way', 'unclear', 'unclear'],
  );
  // North past it and back south: each bound has a pass of its own.
  const thereAndBack = road([0, 0], [0, 700], [300, 700], [300, 300], [0, 500], [-300, 500]);
  assert.equal(wayOf(thereAndBack, 'Northbound'), 'its-way');
  assert.equal(wayOf(thereAndBack, 'Westbound'), 'its-way');
});
