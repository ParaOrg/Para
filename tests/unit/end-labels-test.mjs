// Where a direction's Start and End labels sit on the map
// (src/features/routes/model/end-labels.ts): on the first box of the head's
// place its line passes, and on the last box of the tail's place, whether or
// not it passes the route's own head or tail box (one rule, mirrored), not
// where the line starts and stops, since a jeep that runs on past its tail to
// turn round is still called by its tail. A label stays at the line's own
// point when the line passes no box of its place or starts or stops in the
// box; both stay when the End would come before the Start. Each hotspot the
// line passes beyond a label that moved is named on its box as the trip's
// stops are, boxes of one written name passed one after another once, and the
// line's own ends are bare; a picked ride's own ends follow the ride, one S
// and one E at most (end-marks.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/end-labels-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { endLabelsAt } from '../../src/features/routes/model/end-labels.ts';
import { endMark, stopsBeyond } from '../../src/features/routes/model/end-marks.ts';
import { rideEnds } from '../../src/features/routes/map/direction-arrows.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { placeKey } from '../../src/features/routes/model/places.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { travelLine } from '../../src/features/routes/model/ride.ts';
import { isLoop, servedBy } from '../../src/features/routes/model/routes.ts';
import { metresOf, passesAlong } from '../../src/features/routes/geo/passes-along.ts';
import { haversine, lineLength } from '../../src/shared/utils/geo.ts';

/** A box about 22 m a side around (lng, lat), a jeep hintuan unless said otherwise. */
const box = (id, lng, { lat = 14.65, informal = null, kind = 'hintuan', tall = false } = {}) => {
  const [s, n] = tall ? [14.6495, 14.6515] : [lat - 0.0001, lat + 0.0001];
  const [w, e] = [lng - 0.0001, lng + 0.0001];
  return {
    id,
    name: id,
    informal,
    aliases: [],
    kind,
    point: { type: 'Point', coordinates: [lng, tall ? 14.65 : lat] },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [w, s],
          [e, s],
          [e, n],
          [w, n],
          [w, s],
        ],
      ],
    },
    note: null,
    createdAt: '2026-11-30T00:00:00Z',
  };
};
/** A road running east along `lat`, a vertex every 0.001° (about 108 m). */
const road = (fromLng, toLng, lat = 14.65) => {
  const out = [];
  for (let lng = fromLng; lng <= toLng + 1e-9; lng += 0.001)
    out.push([Number(lng.toFixed(6)), lat]);
  return out;
};
/** A jeep direction from `head` to `tail` along `line`. */
const jeep = (line, head, tail) => ({
  id: 'v',
  routeId: 'r',
  name: `${head.id} → ${tail.id}`,
  originTerminal: null,
  destinationTerminal: null,
  shape: { type: 'LineString', coordinates: line },
  reversed: false,
  confidence: 'drawn',
  route: {
    id: 'r',
    signboard: null,
    longName: null,
    mode: 'jeepney',
    fareNote: null,
    headHotspotId: head.id,
    tailHotspotId: tail.id,
    via: null,
    name: `${head.id} – ${tail.id}`,
  },
});
const near = (a, b, m = 2) =>
  assert.ok(haversine(a, b) < m, `${a} is ${haversine(a, b).toFixed(1)} m from ${b}`);
const last = (line) => line[line.length - 1];

// A road east from 121.000 to 121.010: Tala's box at its start, Philcoa's at 121.006.
const ROAD = road(121.0, 121.01);
const TALA = box('Tala', 121.0);
const PHILCOA = box('Philcoa', 121.006);

test('a line that runs on past its tail box: the End at the middle of the pass, the Start in its box at the line’s start', () => {
  const labels = endLabelsAt(jeep(ROAD, TALA, PHILCOA), [TALA, PHILCOA]);
  near(labels.to, [121.006, 14.65]);
  assert.ok(labels.toM < labels.lineM - 400, 'about 430 m before the line ends');
  assert.deepEqual(labels.from, ROAD[0], 'the line starts in its head box: the Start stays');
  assert.equal(labels.fromM, 0);
});

test('a line that starts before its head box: the Start at the middle of its first pass', () => {
  const head = box('Head', 121.003);
  const end = box('End', 121.01);
  const labels = endLabelsAt(jeep(ROAD, head, end), [head, end]);
  near(labels.from, [121.003, 14.65]);
  assert.deepEqual(labels.to, last(ROAD), 'the line stops in its tail box: the End stays');
});

test('a box the line passes twice: the End on its last pass, the Start on its first', () => {
  // East along 14.65°, up a side street, and back west along 14.651°: a tall box spans both roads.
  const line = [...road(121.002, 121.008), ...road(120.995, 121.008, 14.651).reverse()];
  const twice = box('Twice', 121.004, { tall: true });
  const start = box('Start', 121.002);
  const far = box('Far', 120.995, { lat: 14.651 });
  const outward = endLabelsAt(jeep(line, start, twice), [start, twice]);
  near(outward.to, [121.004, 14.651]);
  const back = endLabelsAt(jeep(line, twice, far), [twice, far]);
  near(back.from, [121.004, 14.65]);
});

test('a line that passes no box of its place, or whose box has no area, keeps the label at its own point', () => {
  const missed = box('Elsewhere', 121.02);
  const labels = endLabelsAt(jeep(ROAD, TALA, missed), [TALA, missed]);
  assert.deepEqual(labels.to, last(ROAD));
  const bare = { ...PHILCOA, area: null };
  assert.deepEqual(endLabelsAt(jeep(ROAD, TALA, bare), [TALA, bare]).to, last(ROAD));
});

test('a hintuan the direction lists, past the tail box: the End still on the box, the hintuan a stop beyond it', () => {
  const cityHall = box('City Hall', 121.008);
  const labels = endLabelsAt(jeep(ROAD, TALA, PHILCOA), [TALA, PHILCOA, cityHall]);
  near(labels.to, [121.006, 14.65]);
  assert.deepEqual(
    labels.beyond.map((s) => s.name),
    ['City Hall'],
  );
});

/** The names of the stops beyond a direction's moved labels, in travel order. */
const named = (labels) => labels.beyond.map((s) => s.name);

test('a box of the tail’s own place past the route’s own: the End on that last box, none of the place beyond it', () => {
  const tail = { ...PHILCOA, informal: 'Philcoa' };
  const cityHall = box('Quezon City Hall', 121.008, { informal: 'Philcoa' });
  const nha = box('NHA Interchange', 121.009, { kind: 'terminal' });
  const labels = endLabelsAt(jeep(ROAD, TALA, tail), [TALA, tail, cityHall, nha]);
  near(labels.to, [121.008, 14.65]);
  assert.deepEqual(named(labels), ['NHA Interchange']);
  near(labels.beyond[0].at, [121.009, 14.65]);
  assert.ok(labels.beyond.every((s) => s.metres > labels.toM));
});

test('a line that never passes the tail’s own box but passes another box of its place: the End on that box', () => {
  // Philcoa's own box off the road, north of it: the line never meets it, as
  // Bagong Silang Kanan 5 → Philcoa never meets "Philcoa underpass to Memorial
  // Circle", but it passes the place's Commonwealth box, and runs on to a terminal.
  const tail = box('Philcoa underpass', 121.006, { lat: 14.655, informal: 'Philcoa' });
  const commonwealth = box('Commonwealth', 121.007, { informal: 'Philcoa' });
  const nha = box('NHA Interchange', 121.009, { kind: 'terminal' });
  const labels = endLabelsAt(jeep(ROAD, TALA, tail), [TALA, tail, commonwealth, nha]);
  near(labels.to, [121.007, 14.65]);
  assert.ok(labels.toM < labels.lineM - 200, 'the line drawn on past it');
  assert.deepEqual(named(labels), ['NHA Interchange']);
});

test('a line that passes no box of the tail’s place: the End stays at the line’s end', () => {
  const tail = box('Philcoa', 121.006, { lat: 14.655, informal: 'Philcoa' });
  const cityHall = box('Quezon City Hall', 121.008);
  const labels = endLabelsAt(jeep(ROAD, TALA, tail), [TALA, tail, cityHall]);
  assert.deepEqual(labels.to, last(ROAD));
  assert.equal(labels.toM, labels.lineM);
  assert.deepEqual(labels.beyond, []);
});

test('a line that passes no hotspot past its moved End: no stop beyond it', () => {
  const labels = endLabelsAt(jeep(ROAD, TALA, PHILCOA), [TALA, PHILCOA]);
  assert.ok(labels.toM < labels.lineM);
  assert.deepEqual(labels.beyond, []);
});

test('a line that starts before its head’s place: each hotspot it passes there is a stop beyond the Start', () => {
  const head = box('Simbahan', 121.004, { informal: 'Phase 1' });
  const sanRoque = box('San Roque', 121.002);
  const depot = box('Depot', 121.001, { kind: 'terminal' });
  const end = box('End', 121.01);
  const labels = endLabelsAt(jeep(ROAD, head, end), [head, end, sanRoque, depot]);
  near(labels.from, [121.004, 14.65]);
  assert.deepEqual(named(labels), ['Depot', 'San Roque']);
});

test('a line that meets its head’s place at another of its boxes first: the Start on that box, none of the place beyond it', () => {
  // Two Phase 5 boxes of Bagong Silang's place, then Kanlaon, the route's own head box.
  const head = box('Kanlaon', 121.004, { informal: 'Bagong Silang' });
  const phase5a = { ...box('a', 121.001, { informal: 'Bagong Silang' }), name: 'Phase 5' };
  const phase5b = { ...box('b', 121.002, { informal: 'Bagong Silang' }), name: 'Phase 5' };
  const end = box('End', 121.01);
  const labels = endLabelsAt(jeep(ROAD, head, end), [head, end, phase5b, phase5a]);
  near(labels.from, [121.001, 14.65]);
  assert.ok(labels.fromM > 50 && labels.fromM < 150, `the Start ${labels.fromM.toFixed(0)} m in`);
  assert.deepEqual(labels.beyond, []);
});

test('a line that never passes the head’s own box but passes another box of its place: the Start on that box', () => {
  // Kanlaon off the road, north of it: the line never meets the box, but passes Phase 5, of its place.
  const head = box('Kanlaon', 121.002, { lat: 14.655, informal: 'Bagong Silang' });
  const phase5 = { ...box('a', 121.003, { informal: 'Bagong Silang' }), name: 'Phase 5' };
  const depot = box('Depot', 121.001, { kind: 'terminal' });
  const end = box('End', 121.01);
  const labels = endLabelsAt(jeep(ROAD, head, end), [head, end, phase5, depot]);
  near(labels.from, [121.003, 14.65]);
  assert.deepEqual(named(labels), ['Depot']);
});

test('a line that passes no box of the head’s place: the Start stays at the line’s start', () => {
  const head = box('Kanlaon', 121.002, { lat: 14.655, informal: 'Bagong Silang' });
  const phase5 = { ...box('a', 121.003), name: 'Phase 5' };
  const end = box('End', 121.01);
  const labels = endLabelsAt(jeep(ROAD, head, end), [head, end, phase5]);
  assert.deepEqual(labels.from, ROAD[0]);
  assert.equal(labels.fromM, 0);
  assert.deepEqual(labels.beyond, []);
});

test('boxes of one written name passed one after another beyond a label are one stop, at the box nearest the label', () => {
  // Before the Start: two Phase 5 boxes of a place of their own, then Kanlaon, the head's box.
  const head = box('Kanlaon', 121.004, { informal: 'Bagong Silang' });
  const phase5a = { ...box('a', 121.001), name: 'Phase 5' };
  const phase5b = { ...box('b', 121.002), name: 'Phase 5' };
  // After the End: two Twin boxes, a Lone box, and Twin again: not one after another, so its own.
  const tail = box('Tail', 121.0055);
  const twin1 = { ...box('t1', 121.007, { kind: 'terminal' }), name: 'Twin' };
  const twin2 = { ...box('t2', 121.0075, { kind: 'terminal' }), name: 'Twin' };
  const lone = box('Lone', 121.0085, { kind: 'terminal' });
  const twin3 = { ...box('t3', 121.0095, { kind: 'terminal' }), name: 'Twin' };
  const labels = endLabelsAt(jeep(ROAD, head, tail), [
    head,
    tail,
    phase5a,
    phase5b,
    twin1,
    twin2,
    lone,
    twin3,
  ]);
  assert.deepEqual(
    labels.beyond.map((s) => [s.name, s.hotspotId]),
    [
      ['Phase 5', 'b'],
      ['Twin', 't1'],
      ['Lone', 'Lone'],
      ['Twin', 't3'],
    ],
  );
  near(labels.beyond[0].at, [121.002, 14.65]);
  near(labels.beyond[1].at, [121.007, 14.65]);
  // Each label stands for every box of its run, its own first: hidden when any of them is picked.
  assert.deepEqual(
    labels.beyond.map((s) => s.boxIds),
    [['b', 'a'], ['t1', 't2'], ['Lone'], ['t3']],
  );
});

test('a hotspot past the End that a jeep does not stop at, a ferry’s station: no stop beyond it', () => {
  const tail = { ...PHILCOA, informal: 'Philcoa' };
  const pier = { ...box('PRFS Pier', 121.008), line: 'PRFS' };
  const labels = endLabelsAt(jeep(ROAD, TALA, tail), [TALA, tail, pier]);
  assert.ok(labels.toM < labels.lineM);
  assert.deepEqual(labels.beyond, []);
});

test('an End that would come before the Start: both stay at the line’s own points', () => {
  // Out east past the tail's box, back west past the head's: the line starts nearer the head's.
  const line = [...road(121.0, 121.008), ...road(121.001, 121.008, 14.651).reverse()];
  const head = box('Head', 121.0015, { lat: 14.651 });
  const tail = box('Tail', 121.005);
  const labels = endLabelsAt(jeep(line, head, tail), [head, tail]);
  assert.deepEqual([labels.from, labels.to], [line[0], last(line)]);
  assert.deepEqual(labels.beyond, []);
});

/** Labels on ROAD at vertices `from` and `to`, with a stop beyond each that moved: Depot at 1, NHA at 9. */
const labelsAt = (from, to) => {
  const metres = (i) => lineLength(ROAD.slice(0, i + 1));
  const stop = (name, i) => ({ hotspotId: name, name, at: ROAD[i], metres: metres(i) });
  return {
    from: ROAD[from],
    to: ROAD[to],
    fromM: metres(from),
    toM: metres(to),
    lineM: lineLength(ROAD),
    beyond: [...(from > 1 ? [stop('Depot', 1)] : []), ...(to < 9 ? [stop('NHA', 9)] : [])],
  };
};
/** A ride's pale on ROAD as useRideTo cuts it, between vertices: the way before it and the rest. */
const pale = (from, to) => [ROAD.slice(0, from + 1), ROAD.slice(to)].filter((l) => l.length > 1);
/** An end's mark: [where, paled, the ride's S or E]. */
const mark = (end, labels, cut) => {
  const m = endMark(ROAD, end, labels, cut);
  return [m.at, m.paled, m.isRideEnd];
};
/** The stops beyond, each [name, paled]. */
const beyond = (labels, cut) => stopsBeyond(ROAD, labels, cut).map((s) => [s.label, s.paled]);
const END = ROAD.length - 1;

test('no ride: each end on its box wears the S or E; the stops beyond, as any stop at rest', () => {
  const labels = labelsAt(2, 7);
  assert.deepEqual(mark('to', labels, undefined), [ROAD[7], false, true]);
  assert.deepEqual(mark('from', labels, undefined), [ROAD[2], false, true]);
  assert.deepEqual(beyond(labels, undefined), [
    ['Depot', false],
    ['NHA', false],
  ]);
});

test('a start picked alone: the ends and the stops beyond all on the pale, neither the S nor the E', () => {
  const labels = labelsAt(2, 7);
  assert.deepEqual(mark('to', labels, [ROAD]), [ROAD[7], true, false]);
  assert.deepEqual(beyond(labels, [ROAD]), [
    ['Depot', true],
    ['NHA', true],
  ]);
});

test('a label that never moved: at the line’s own end, as before', () => {
  const labels = labelsAt(0, END);
  assert.deepEqual(mark('to', labels, undefined), [last(ROAD), false, true]);
  assert.deepEqual(mark('to', labels, pale(2, 4)), [last(ROAD), true, false]);
  assert.deepEqual(mark('from', labels, pale(2, 4)), [ROAD[0], true, false]);
  assert.deepEqual(beyond(labels, pale(2, 4)), []);
});

test('a ride that stops before the tail box, or starts after the head box: the ends and the stops beyond on the pale', () => {
  const labels = labelsAt(2, 7);
  const cut = pale(4, 5);
  assert.deepEqual(mark('to', labels, cut), [ROAD[7], true, false]);
  assert.deepEqual(mark('from', labels, cut), [ROAD[2], true, false]);
  assert.deepEqual(beyond(labels, cut), [
    ['Depot', true],
    ['NHA', true],
  ]);
});

test('a stop picked past the tail box, or before the head box: the box plain on the ride, the S and E on the picks', () => {
  const labels = labelsAt(4, 6);
  const cut = pale(3, 8);
  assert.deepEqual(mark('to', labels, cut), [ROAD[6], false, false]);
  assert.deepEqual(mark('from', labels, cut), [ROAD[4], false, false]);
  assert.deepEqual(beyond(labels, cut), [
    ['Depot', true],
    ['NHA', true],
  ]);
});

test('a ride on to the End, which stops on the tail box: the E there, the stops beyond it on the pale', () => {
  const labels = labelsAt(2, 7);
  assert.deepEqual(mark('to', labels, pale(3, 7)), [ROAD[7], false, true]);
  assert.deepEqual(beyond(labels, pale(3, 7)), [
    ['Depot', true],
    ['NHA', true],
  ]);
  // An end picked with no start: the ride from the Start's box, the S there, the stop before it pale.
  assert.deepEqual(mark('from', labels, pale(2, 6)), [ROAD[2], false, true]);
  assert.deepEqual(beyond(labels, pale(2, 6)), [
    ['Depot', true],
    ['NHA', true],
  ]);
});

test('a ride from a stop before the Start on to one past the End: both labels plain on the ride', () => {
  const labels = labelsAt(2, 7);
  const cut = pale(1, 9);
  assert.deepEqual(mark('from', labels, cut), [ROAD[2], false, false]);
  assert.deepEqual(mark('to', labels, cut), [ROAD[7], false, false]);
  assert.deepEqual(beyond(labels, cut), [
    ['Depot', false],
    ['NHA', false],
  ]);
});

/** An end's mark on a ride picked backwards or not: [where, paled, wears the ride's mark, which]. */
const role = (end, labels, cut, isBackwards) => {
  const m = endMark(ROAD, end, labels, cut, isBackwards);
  return [m.at, m.paled, m.isRideEnd, m.mark];
};

test('a stop past the End made the start, the End row tapped: ridden back to the End, its E on the End’s label', () => {
  // Quezon City Hall at 9, past the Philcoa End at 7: the ride runs from 9 back to 7.
  assert.deepEqual(role('to', labelsAt(2, 7), pale(7, 9), true), [ROAD[7], false, true, 'end']);
  assert.deepEqual(role('from', labelsAt(2, 7), pale(7, 9), true), [ROAD[2], true, false, 'end']);
});

test('a stop before the Start tapped as the end, no start: ridden back from the Start, its S on the Start’s label', () => {
  assert.deepEqual(role('from', labelsAt(2, 7), pale(1, 2), true), [ROAD[2], false, true, 'start']);
});

test('a stop before the Start made the start, the Start row tapped: the E on the Start’s label', () => {
  assert.deepEqual(role('from', labelsAt(2, 7), pale(1, 2), false), [ROAD[2], false, true, 'end']);
});

test('rideEnds: a ride from past the End back to it marks the End’s label E, the Start’s bare', () => {
  const ride = {
    id: 'v',
    line: ROAD,
    from: 'Tala',
    to: 'Philcoa',
    labelsAt: labelsAt(2, 7),
    pale: pale(7, 9),
    isBackwards: true,
  };
  const look = rideEnds([ride]).map((e) => [e.end, e.isMarked, e.isMarked && e.mark]);
  assert.deepEqual(look, [
    ['from', false, false],
    ['to', true, 'end'],
  ]);
});

test('rideEnds: each end where endMark puts it, one S and one E at most, the line’s own ends bare', () => {
  const ride = { id: 'v', line: ROAD, from: 'Tala', to: 'Philcoa', labelsAt: labelsAt(2, 7) };
  const look = (rides) => rideEnds(rides).map((e) => [e.end, e.name, e.at, e.paled, e.isMarked]);
  assert.deepEqual(look([ride]), [
    ['from', 'Tala', ROAD[2], false, true],
    ['to', 'Philcoa', ROAD[7], false, true],
  ]);
  assert.deepEqual(look([{ ...ride, pale: pale(4, 5) }]), [
    ['from', 'Tala', ROAD[2], true, false],
    ['to', 'Philcoa', ROAD[7], true, false],
  ]);
});

/** A committed file under public/data/, as JSON. */
const publicData = (path) =>
  JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));

/** Every published direction with a line, as the app reads it, its labels and its end boxes. */
const published = () => {
  const map = readIndexFile(publicData('index.v6.json'), 'index.v6.json');
  return map.directions
    .filter((v) => v.shape && !isLoop(v))
    .map((indexed) => {
      const shape = readLineFile(publicData(`lines/${indexed.id}.json`), indexed.id);
      const v = { ...indexed, shape };
      const box = (id) => map.hotspots.find((s) => s.id === id);
      const [head, tail] = [box(v.route.headHotspotId), box(v.route.tailHotspotId)];
      const ends = v.reversed ? { from: tail, to: head } : { from: head, to: tail };
      return {
        v,
        box,
        hotspots: map.hotspots,
        line: travelLine(v, map.hotspots),
        labels: endLabelsAt(v, map.hotspots),
        ends,
      };
    });
};

test('the published map: the Start on the first box of its head’s place the line passes, the End on the last of its tail’s, or each at its line’s own point, the Start before the End, each stop beyond on its box, and some moved', () => {
  const all = published();
  assert.ok(all.length > 20, `${all.length} directions read`);
  let moved = 0;
  for (const { v, box, hotspots, line, labels, ends } of all) {
    // The Start on the first pass of any box of the head's place and the End on the last of the
    // tail's, whether or not the line passes the route's own box; with none, at the line's own point.
    const along = metresOf(line);
    const lineM = along[along.length - 1];
    const placePasses = (own) =>
      hotspots
        .filter((s) => s.area && servedBy(s, v.route) && placeKey(s) === placeKey(own))
        .flatMap((s) => passesAlong(line, along, hotspotRing(s)).map((p) => ({ box: s, ...p })))
        .sort((a, b) => a.from + a.to - (b.from + b.to));
    const isBothAtTips = labels.fromM === 0 && labels.toM === lineM;
    for (const [end, tip, pick, reachesTip] of [
      ['from', line[0], (ps) => ps[0], (p) => p.from <= 1],
      ['to', last(line), (ps) => ps.at(-1), (p) => p.to >= lineM - 1],
    ]) {
      const pass = ends[end] && pick(placePasses(ends[end]));
      const at = labels[end];
      if (!pass || reachesTip(pass)) {
        assert.deepEqual(at, tip, `${v.name}: its ${end} label moved off the line’s own point`);
        continue;
      }
      if (at === tip) {
        // Only when the End would come before the Start: then both stay.
        assert.ok(isBothAtTips, `${v.name}: its ${end} label stayed at the line’s own point`);
        continue;
      }
      moved++;
      const off = distanceToRingM(at, hotspotRing(pass.box));
      assert.ok(
        off <= 5,
        `${v.name}: its ${end} label is ${off.toFixed(1)} m off ${pass.box.name}`,
      );
      const m = labels[`${end}M`];
      assert.ok(Math.abs(m - (pass.from + pass.to) / 2) < 1, `${v.name}: its ${end} not mid-pass`);
    }
    assert.ok(labels.fromM <= labels.toM, `${v.name}: the Start comes after the End`);
    for (const stop of labels.beyond) {
      const off = distanceToRingM(stop.at, hotspotRing(box(stop.hotspotId)));
      assert.ok(off <= 5, `${v.name}: ${stop.name} is named ${off.toFixed(1)} m off its box`);
      assert.ok(stop.metres < labels.fromM || stop.metres > labels.toM, `${v.name}: ${stop.name}`);
    }
    // One label per written name passed one after another on each side.
    labels.beyond.forEach((stop, i) => {
      const next = labels.beyond[i + 1];
      const isSameSide = next && next.metres < labels.fromM === stop.metres < labels.fromM;
      assert.ok(!isSameSide || next.name !== stop.name, `${v.name}: ${stop.name} twice in a row`);
    });
  }
  assert.ok(moved > 0, 'no label moved');
});

test('the published map: Novaliches → Philcoa is marked at its Philcoa box, City Hall’s boxes named beyond it', () => {
  const trip = published().find(({ v }) => v.name === 'Novaliches → Philcoa');
  assert.ok(trip, 'on the published map');
  assert.notEqual(trip.labels.to, last(trip.line), 'moved off the line’s end');
  assert.equal(trip.ends.to.name, 'Philcoa');
  assert.deepEqual(named(trip.labels), ['Quezon City Hall', 'Quezon City Hall NHA Interchange']);
});

test('the published map: Bagong Silang Kanan 5 → Philcoa, which never passes its own tail box, is marked at the Philcoa box it passes, City Hall’s boxes named beyond it', () => {
  const trip = published().find(({ v }) => v.name === 'Bagong Silang Kanan 5 → Philcoa');
  assert.ok(trip, 'on the published map');
  assert.equal(trip.ends.to.name, 'Philcoa underpass to Memorial Circle');
  const philcoa = trip.hotspots.find((s) => s.id === '3fc68d52-0c9d-4117-95e6-eae2cdad9213');
  assert.equal(philcoa?.name, 'Philcoa');
  assert.ok(distanceToRingM(trip.labels.to, hotspotRing(philcoa)) <= 5, 'on the Philcoa box');
  assert.ok(trip.labels.lineM - trip.labels.toM > 1500, 'about 2 km before the line ends');
  assert.deepEqual(named(trip.labels), ['Quezon City Hall', 'Quezon City Hall NHA Interchange']);
});

test('the published map: Bagong Silang Kanan 5’s Start is on its first Phase 5 box, before Kanlaon, and no Phase 5 is beyond it', () => {
  const trips = published().filter(({ v }) => v.name.startsWith('Bagong Silang Kanan 5 →'));
  assert.equal(trips.length, 4, 'four directions from Bagong Silang Kanan 5');
  for (const { v, hotspots, labels, ends } of trips) {
    assert.equal(ends.from.name, 'Kanlaon');
    const phase5 = hotspots.filter((s) => s.name === 'Phase 5' && s.area);
    const off = Math.min(...phase5.map((s) => distanceToRingM(labels.from, hotspotRing(s))));
    assert.ok(off <= 5, `${v.name}: the Start is ${off.toFixed(1)} m off Phase 5`);
    assert.ok(distanceToRingM(labels.from, hotspotRing(ends.from)) > 100, `${v.name}: at Kanlaon`);
    assert.deepEqual(
      labels.beyond.filter((s) => s.name === 'Phase 5'),
      [],
      `${v.name}: Phase 5 named beyond`,
    );
  }
});
