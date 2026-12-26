// What the studio's Public map says about the published map, and where it finds what waits for the
// next one (features/studio/public-view).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  publishedCounts,
  waitingWords,
} from '../../src/features/studio/public-view/published-words.ts';
import { waitingPlace } from '../../src/features/studio/public-view/waiting-place.ts';

const shape = (...coordinates) => ({ type: 'LineString', coordinates });
const OUT = [
  [121, 14],
  [121.1, 14.1],
];
const direction = (id, routeId, extra = {}) => ({ id, routeId, shape: shape(...OUT), ...extra });
const hotspot = (id) => ({ id, name: id, point: { type: 'Point', coordinates: [121, 14] } });
const waiting = (kind, id, status) => ({ kind, id, status, label: id, revision: 1 });

test('a route counts once for its two directions, and a signboard once for the routes that wear it', () => {
  const published = {
    directions: [
      direction('a1', 'a', { signboards: ['x.svg', 'y.svg'] }),
      direction('a2', 'a', { signboards: ['x.svg'] }),
      direction('b1', 'b'),
    ],
    hotspots: [hotspot('h')],
  };
  assert.deepEqual(publishedCounts(published), [
    { count: 2, label: 'routes' },
    { count: 1, label: 'hotspot' },
    { count: 2, label: 'signboards' },
  ]);
});

test('what waits is said by what the publish does to it', () => {
  const up = waiting('route', 'a', 'approved');
  const down = waiting('route', 'b', 'taken_down');
  assert.equal(waitingWords([up, up, down]), '2 reach the map, 1 leaves it');
  assert.equal(waitingWords([up]), '1 reaches the map');
  assert.equal(waitingWords([down, down]), '2 leave the map');
});

test('what reaches the map is found on the studio’s, what leaves it on the published one', () => {
  const studio = {
    directions: [direction('n1', 'new'), direction('n2', 'new')],
    hotspots: [hotspot('kept')],
  };
  const published = { directions: [direction('o1', 'old')], hotspots: [hotspot('gone')] };
  const find = (kind, id, status) => waitingPlace(waiting(kind, id, status), studio, published);
  assert.deepEqual(find('route', 'new', 'approved'), { kind: 'route', lines: [OUT, OUT] });
  assert.deepEqual(find('route', 'old', 'taken_down'), { kind: 'route', lines: [OUT] });
  assert.equal(find('hotspot', 'gone', 'taken_down')?.hotspot.id, 'gone');
  // Not on the map it would be shown from: nothing to show, rather than the other map's.
  assert.equal(find('route', 'old', 'approved'), null);
  assert.equal(find('hotspot', 'kept', 'taken_down'), null);
});

test('a route with nothing drawn has no place', () => {
  const studio = { directions: [{ ...direction('n1', 'new'), shape: null }], hotspots: [] };
  assert.equal(waitingPlace(waiting('route', 'new', 'approved'), studio, studio), null);
});
