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

test('a ground crossing costs about 200 m of walking; mid-block fits a turn and is refused', () => {
  assert.match(profile, /local CROSSING_SECONDS = 200 \/ WALKING_SPEED_MS\n/);
  const midBlock = number('MID_BLOCK_SECONDS');
  // OSRM keeps a turn's weight in 16 bits of tenths of a second.
  assert.ok(midBlock * 10 < 2 ** 15, `${midBlock} s does not fit a turn`);
  assert.ok(
    midBlock > NO_WALK_SECONDS,
    'a mid-block crossing must make the Worker refuse the walk',
  );
});

test('crossings with their own signals count as a junction', () => {
  assert.match(profile, /'crossing'\) == 'traffic_signals'/);
  assert.match(profile, /if turn\.has_traffic_light then return true end/);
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
});
