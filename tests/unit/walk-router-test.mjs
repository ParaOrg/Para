// The walking router's rules as files hold them (router/, scripts/router/; the plan,
// .scratch/walking-router/README.md, section 6): the profile keeps trunk roads in a class every
// walk excludes and prices crossings as the owner asked; every walk case lies in the map's box;
// the suite's judge flags what the rules forbid. The walks themselves run in CI against the real
// graph (scripts/router/check-walks.mjs).
//
//   node --test tests/unit/walk-router-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { NO_WALK_SECONDS, problemsOf, walkQuery } from '../../scripts/router/check-walks.mjs';
import { readPanningBox } from '../../scripts/tiles/area.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const profile = read('router/para-foot.lua');
const cases = JSON.parse(read('router/walk-cases.json'));
const number = (name) => Number(new RegExp(`local ${name} = ([\\d./ ]+)\\n`).exec(profile)?.[1]);

test('trunk roads stay in the graph only in the class every walk excludes', () => {
  assert.match(profile, /profile\.excludable = Sequence \{ Set \{ 'trunk' \} \}/);
  assert.match(profile, /NEVER_ALONG = \{ trunk = true, trunk_link = true \}/);
  assert.match(walkQuery([121, 14.6], [121.001, 14.6]), /[?&]exclude=trunk(&|$)/);
});

// The most foot.lua's process_turn gives a turn's duration: its u-turn penalty. Signals cost
// nothing here (traffic_light_penalty = 0).
const FOOT_TURN_SECONDS = 2;

test('a ground crossing costs about 200 m of walking; mid-block fits a turn and is refused', () => {
  assert.match(profile, /local CROSSING_SECONDS = 200 \/ WALKING_SPEED_MS\n/);
  assert.match(profile, /traffic_light_penalty = 0\n/);
  const midBlock = number('MID_BLOCK_SECONDS');
  // OSRM keeps a turn's weight, its duration and its cost, in 16 bits of tenths of a second.
  assert.ok((midBlock + FOOT_TURN_SECONDS) * 10 < 2 ** 15, `${midBlock} s does not fit a turn`);
  assert.ok(
    midBlock > NO_WALK_SECONDS,
    'a mid-block crossing must make the Worker refuse the walk',
  );
});

test('a step on and off a big road mid-block is dear, and never refused on its own', () => {
  const step = number('MID_BLOCK_STEP_SECONDS');
  const crossing = 200 / (5 / 3.6);
  assert.ok(step > crossing && 2 * step + 2 * crossing < NO_WALK_SECONDS, `${step} s`);
});

test('crossing points come from the road facts and reach each turn as signals', () => {
  assert.match(profile, /local ROAD_FACTS = '\/data\/road-facts\.txt'\n/);
  assert.match(profile, /if crossing_points\[node:id\(\)\] then result\.traffic_lights = true end/);
  assert.match(profile, /call_tagless_node_function = true\n/);
  assert.match(
    profile,
    /local function is_crossing_point\(turn\) return turn\.has_traffic_light end/,
  );
  assert.match(profile, /if halves\[way:id\(\)\] then big = big \+ 1 end/);
});

test('private roads are walkable at a third of the speed', () => {
  assert.equal(number('PRIVATE_SLOWER'), 3);
});

test('every walk case has its own id, lies in the box and has a bound', () => {
  const { west, south, east, north } = readPanningBox();
  const inBox = ([lng, lat]) => lng >= west && lng <= east && lat >= south && lat <= north;
  assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  for (const testCase of cases) {
    assert.ok(inBox(testCase.from) && inBox(testCase.to), testCase.id);
    assert.ok(testCase.maxMetres > 0, testCase.id);
  }
});

const walk = { code: 'Ok', routes: [{ distance: 300, duration: 216, weight: 300 }], waypoints: [] };
const clean = { crossings: [], footbridges: [], alongTrunkMetres: 0 };

test('the judge passes a clean walk and flags what the rules forbid', () => {
  assert.deepEqual(problemsOf({ maxMetres: 400 }, walk, clean), []);
  assert.deepEqual(problemsOf({}, { code: 'NoRoute', routes: [] }, clean), ['no walk (NoRoute)']);
  const midBlock = { ...clean, crossings: [{ road: 'Taft Avenue', isMidBlock: true }] };
  assert.deepEqual(problemsOf({}, walk, midBlock), ['crosses Taft Avenue mid-block']);
  assert.deepEqual(problemsOf({}, walk, { ...clean, alongTrunkMetres: 50 }), [
    '50 m along a trunk road',
  ]);
  const refused = { ...walk, routes: [{ ...walk.routes[0], weight: 216 + NO_WALK_SECONDS + 1 }] };
  assert.deepEqual(problemsOf({}, refused, clean), ['the Worker would refuse it']);
  assert.deepEqual(problemsOf({ footbridge: 'Frassati' }, walk, clean), [
    'does not take the Frassati',
  ]);
  assert.deepEqual(problemsOf({}, walk, { ...clean, besideTrunkMetres: 25 }), [
    "25 m beside a trunk road's line",
  ]);
});

const at = (road, more) => ({
  road,
  isMidBlock: false,
  isSignalled: false,
  toJunction: 0,
  ...more,
});

test("the judge holds each case's own crossings", () => {
  assert.deepEqual(problemsOf({ crossesOnce: ['Taft'] }, walk, clean), [
    'crosses Taft 0 times, not once',
  ]);
  const twice = { ...clean, crossings: [at('Taft'), at('Taft')] };
  assert.deepEqual(problemsOf({ crossesOnce: ['Taft'] }, walk, twice), [
    'crosses Taft 2 times, not once',
  ]);
  const once = { ...clean, crossings: [at('EDSA')] };
  assert.deepEqual(problemsOf({ crossesNever: ['EDSA'] }, walk, once), [
    'crosses EDSA on the ground',
  ]);
  assert.deepEqual(problemsOf({ signalledBetween: ['EDSA'] }, walk, once), [
    'does not cross EDSA at its signals between junctions',
  ]);
  const signalled = { ...clean, crossings: [at('EDSA', { isSignalled: true, toJunction: null })] };
  assert.deepEqual(problemsOf({ signalledBetween: ['EDSA'] }, walk, signalled), []);
  const along = { ...clean, alongMetres: { Taft: 12 } };
  assert.deepEqual(problemsOf({ neverAlong: ['Taft'] }, walk, along), ["12 m along Taft's line"]);
  const near = { name: 'Cubao Footbridge', metres: 15 };
  assert.deepEqual(problemsOf({ passesNear: near }, walk, { ...clean, middleMetres: 40 }), [
    "passes 40 m from the Cubao Footbridge's middle, over 15 m",
  ]);
  // 300 m of walk between ends about 107 m apart.
  const straight = { from: [121, 14.6], to: [121.001, 14.6], maxStraightRatio: 1.5 };
  assert.deepEqual(problemsOf(straight, walk, clean), ['2.8× the straight line, over 1.5×']);
});
