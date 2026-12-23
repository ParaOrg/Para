// The dot's gaze at what was just picked (src/features/locator/dot-gaze.ts):
// which way it gazes, where its eyes go for it, where on the routes it gazes,
// and what the public map hands it to gaze at.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/dot-gaze-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAZE_PX,
  eyesDeg,
  gazeOffset,
  gazeSubjects,
  gazeToward,
  nearestOnLines,
} from '../../src/features/locator/dot-gaze.ts';

const here = [121.05, 14.7];
const m = 1 / 111_320;

test('it gazes the way on the ground, clockwise from north, as the beam heads', () => {
  assert.equal(gazeToward(here, [here[0], here[1] + 0.01]), 0);
  assert.equal(gazeToward(here, [here[0] + 0.01, here[1]]), 90);
  assert.equal(gazeToward(here, [here[0], here[1] - 0.01]), 180);
  assert.equal(gazeToward(here, [here[0] - 0.01, here[1]]), 270);
});

test('a metre of longitude is shorter than one of latitude: north-east is 45°', () => {
  const to = [here[0] + (100 * m) / Math.cos((here[1] * Math.PI) / 180), here[1] + 100 * m];
  assert.equal(gazeToward(here, to), 45);
});

test('nothing to gaze toward when it is already there', () => {
  assert.equal(gazeToward(here, [here[0] + 0.5 * m, here[1]]), null);
});

test('the eyes go GAZE_PX out, the dot lying north up: east right, north up', () => {
  assert.deepEqual(gazeOffset(90), { x: GAZE_PX, y: 0 });
  assert.deepEqual(gazeOffset(0), { x: 0, y: -GAZE_PX });
  assert.deepEqual(gazeOffset(180), { x: 0, y: GAZE_PX });
  assert.deepEqual(gazeOffset(270), { x: -GAZE_PX, y: 0 });
  for (let deg = 0; deg < 360; deg += 15) {
    const { x, y } = gazeOffset(deg);
    assert.ok(Math.abs(Math.hypot(x, y) - GAZE_PX) < 0.1, `${deg}°: ${x},${y}`);
  }
});

test('on the routes, the point nearest the dot, between their points too', () => {
  const across = [
    [here[0] - 0.01, here[1] + 0.001],
    [here[0] + 0.01, here[1] + 0.001],
  ];
  const far = [
    [here[0] + 0.05, here[1]],
    [here[0] + 0.06, here[1]],
  ];
  const p = nearestOnLines(here, [far, across]);
  assert.ok(Math.abs(p[0] - here[0]) < 1e-9 && Math.abs(p[1] - (here[1] + 0.001)) < 1e-9, p.join());
  // A degree east is shorter than one north: 0.004 of the one is nearer than 0.0039 of the other.
  const east = [here[0] + 0.004, here[1]];
  assert.deepEqual(nearestOnLines(here, [[[here[0], here[1] + 0.0039]], [east]]), east);
  assert.equal(nearestOnLines(here, []), null);
  assert.deepEqual(nearestOnLines(here, [[[1, 2]]]), [1, 2]);
});

// ------------------------------------------------- what the public map gazes at

/** The point this many degrees east and north of `here`. */
const at = (east, north) => [here[0] + east, here[1] + north];
const line = (routeId, ...coordinates) => ({
  id: `${routeId}-${coordinates.length}`,
  routeId,
  reversed: false,
  shape: { type: 'LineString', coordinates },
});
// Route A runs past `here` to its north, one way and back; route B passes to its east.
const aOut = line('A', at(-0.01, 0.002), at(0.01, 0.002));
const aBack = line('A', at(0.01, 0.003), at(-0.01, 0.003));
const b = line('B', at(0.004, -0.01), at(0.004, 0.01));
const place = {
  id: 's1',
  kind: 'hintuan',
  name: 'SM Fairview Terminal',
  informal: 'SM Fairview',
  aliases: [],
  point: { type: 'Point', coordinates: at(0.001, -0.001) },
};
const NOTHING = {
  pickedId: null,
  pinAt: null,
  place: null,
  trip: null,
  highlight: null,
  candidates: [],
  litDirections: [],
};
const card = (where, name) => ({ where, card: name, from: 'Tala', ids: [], livery: 'jeep' });

/** The five subjects, first wins: a hintuan on the trip card, a place, a trip, a card, a list. */
const keysOf = (picks) => gazeSubjects({ ...NOTHING, ...picks }, here).map((s) => s.key);
const HINTUAN = 0;
const PLACE = 1;
const TRIP = 2;
const CARD = 3;
const LIST = 4;

test('each thing picked has its own key, in the order that wins; nothing picked has none', () => {
  assert.deepEqual(keysOf({}), [null, null, null, null, null]);
  assert.deepEqual(
    keysOf({
      pickedId: 'h7',
      place,
      trip: aBack,
      highlight: card('list', 'Tala'),
      candidates: [b],
    }),
    ['h7', 'sm fairview', 'A', 'list:Tala', 'B'],
  );
});

test("a card's key tells the list from a hotspot's card, and one of a station's cards from the next", () => {
  assert.equal(keysOf({ highlight: card('hotspot', 'Tala') })[CARD], 'hotspot:Tala');
  assert.equal(keysOf({ highlight: card('hotspot', 'Tala MRT-7') })[CARD], 'hotspot:Tala MRT-7');
});

test('a list of routes is keyed by route, in any order, so SWITCH and a second direction are no pick', () => {
  assert.equal(keysOf({ candidates: [b, aOut, aBack] })[LIST], 'A,B');
  assert.equal(keysOf({ candidates: [aBack, b] })[LIST], 'A,B');
});

test('each subject is gazed at where it is, a route where it comes nearest the fix', () => {
  const eastward = at(0.0035, 0.004);
  for (const [subject, picks, fromHere, fromEastward] of [
    [HINTUAN, { pickedId: 'h7', pinAt: at(0.002, 0.002) }, at(0.002, 0.002), at(0.002, 0.002)],
    [PLACE, { place }, at(0.001, -0.001), at(0.001, -0.001)],
    // The open trip's own line, whatever else is lit.
    [TRIP, { trip: aBack, litDirections: [aBack, b] }, at(0, 0.003), at(0.0035, 0.003)],
    // What is lit, the nearest of it: not all that is listed.
    [
      CARD,
      { highlight: card('list', 'Tala'), litDirections: [aBack, b] },
      at(0, 0.003),
      at(0.004, 0.004),
    ],
    [LIST, { candidates: [aOut, b], litDirections: [aOut, b] }, at(0, 0.002), at(0.004, 0.004)],
    [LIST, { candidates: [aOut, b], litDirections: [b] }, at(0.004, 0), at(0.004, 0.004)],
  ]) {
    for (const [fix, want] of [
      [here, fromHere],
      [eastward, fromEastward],
    ]) {
      const got = gazeSubjects({ ...NOTHING, ...picks }, fix)[subject].at();
      const off = Math.hypot(got[0] - want[0], got[1] - want[1]);
      assert.ok(off < 1e-9, `subject ${subject} from ${fix}: ${got}, not ${want}`);
    }
  }
});

test('with no fix a pin and a place are still somewhere, a route is not; nothing picked is nowhere', () => {
  const all = {
    pickedId: 'h7',
    pinAt: at(0.002, 0.002),
    place,
    trip: aOut,
    highlight: card('list', 'Tala'),
    candidates: [aOut],
    litDirections: [aOut],
  };
  assert.deepEqual(
    gazeSubjects(all, null).map((s) => s.at()),
    [at(0.002, 0.002), at(0.001, -0.001), null, null, null],
  );
  assert.deepEqual(
    gazeSubjects(NOTHING, here).map((s) => s.at()),
    [null, null, null, null, null],
  );
});

// The way the phone faces (eyesDeg): the eyes follow the beam's heading, a pick
// wins while its gaze lasts, and with neither they wander.

test('the eyes look the way the phone faces; a pick wins while its gaze lasts', () => {
  assert.equal(eyesDeg(null, 120), 120);
  assert.equal(eyesDeg(30, 120), 30);
  assert.equal(eyesDeg(0, 120), 0, 'a gaze due north is a gaze, not none');
  assert.equal(eyesDeg(null, 0), 0, 'facing due north is a heading, not none');
  assert.equal(eyesDeg(null, null), null);
});

/** The eyes as the screen shows them: the dot lies north up and turns with the map's bearing. */
function onScreen(deg, bearing) {
  const { x, y } = gazeOffset(deg);
  const t = (-bearing * Math.PI) / 180;
  return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t) };
}
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.15;

test('on a map at a bearing the eyes point the same way on the ground as the beam', () => {
  for (const bearing of [0, 45, 120, 200, 359]) {
    for (const heading of [0, 90, 135, 270, 359]) {
      const want = (((heading - bearing) % 360) + 360) % 360;
      assert.ok(
        near(onScreen(heading, bearing), gazeOffset(want)),
        `facing ${heading}° on a map at ${bearing}°: ${want}° from up on the screen`,
      );
    }
  }
});

test('in the compass view, the map turned with the phone, the eyes look up the screen', () => {
  for (const heading of [0, 1, 90, 120, 200, 359]) {
    assert.ok(near(onScreen(heading, heading), { x: 0, y: -GAZE_PX }), `${heading}°`);
  }
});

test('the heading wraps: 359° and 1° put the eyes a hair apart, 0° and 360° in one place', () => {
  const a = gazeOffset(359);
  const b = gazeOffset(1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.2 * GAZE_PX, JSON.stringify({ a, b }));
  assert.deepEqual(gazeOffset(0), gazeOffset(360));
});
