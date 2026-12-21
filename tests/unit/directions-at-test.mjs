// What stops at a hotspot, for place search on the public map and in the studio
// (src/features/routes/model/directions-at.ts): the map's links read against its directions.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/directions-at-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { directionsAtHotspots } from '../../src/features/routes/model/directions-at.ts';

const direction = (id) => ({ id, name: `${id} → there`, route: null });

const link = (hotspotId, directionId, sequence) => ({ hotspotId, directionId, sequence });

test("a hotspot's directions in its links' sequence order, those not on the map left out", () => {
  const links = [
    link('h1', 'd1', 5),
    link('h2', 'd1', 0),
    link('h1', 'gone', 2),
    link('h1', 'd2', 1),
  ];
  const at = directionsAtHotspots([direction('d1'), direction('d2')], links);
  assert.deepEqual(
    at('h1').map(({ id }) => id),
    ['d2', 'd1'],
  );
  assert.deepEqual(
    at('h2').map(({ id }) => id),
    ['d1'],
  );
  assert.deepEqual(at('unknown'), []);
});

test("the same order as useSavedHotspots' linkedDirectionIds: equal sequences keep the links' order", () => {
  const links = [link('h1', 'd2', 3), link('h1', 'd1', 3), link('h1', 'd3', 0)];
  const directions = [direction('d1'), direction('d2'), direction('d3')];
  const asTheHookLists = links
    .filter((l) => l.hotspotId === 'h1')
    .sort((a, b) => a.sequence - b.sequence)
    .map((l) => l.directionId);
  assert.deepEqual(
    directionsAtHotspots(directions, links)('h1').map(({ id }) => id),
    asTheHookLists,
  );
});

test('the lookups are made once per loaded list, not on every call for a lookup', () => {
  const directions = [direction('d1')];
  const links = [link('h1', 'd1', 0)];
  const first = directionsAtHotspots(directions, links)('h1');
  directions.push(direction('d2'));
  links.push(link('h1', 'd2', 1));
  // The same lists (as a render that loaded nothing new hands them): the lookups made the first time.
  assert.deepEqual(
    directionsAtHotspots(directions, links)('h1').map(({ id }) => id),
    first.map(({ id }) => id),
  );
  // New lists, as a load gives: made again.
  assert.deepEqual(
    directionsAtHotspots([...directions], [...links])('h1').map(({ id }) => id),
    ['d1', 'd2'],
  );
});
