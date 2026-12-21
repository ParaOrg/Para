// What is under the mouse, asked of the map once per mouse event (src/features/routes/map/hover-query.ts):
// every caller of one event reads one query across the layers any of them hovers, each its own
// layers' features in the map's order; a new event asks again; a layer not in the style has none.
// And hoverLayer's enter and leave come as MapLibre's own mouseenter and mouseleave pair's do.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/hover-query-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featuresUnder, hoverLayer } from '../../src/features/routes/map/hover-query.ts';

/** A map whose rendered features are `under()`, topmost first; counts its queries; fires `mousemove` and `mouseout`. */
const fakeMap = (layers, under) => {
  const listeners = { mousemove: [], mouseout: [] };
  const map = {
    queries: [],
    getLayer: (id) => (layers.includes(id) ? { id } : undefined),
    queryRenderedFeatures: (_point, { layers: asked }) => {
      map.queries.push(asked);
      return under().filter((f) => asked.includes(f.layer.id));
    },
    on: (type, fn) => listeners[type].push(fn),
    off: (type, fn) => listeners[type].splice(listeners[type].indexOf(fn), 1),
    fire: (type, e) => [...listeners[type]].forEach((fn) => fn(e)),
  };
  return map;
};
const feature = (layer, id) => ({ layer: { id: layer }, id });
const move = () => ({ originalEvent: {}, point: { x: 1, y: 2 } });

test('one query per event, across every layer asked, each caller its own in order', () => {
  const under = [feature('point', 1), feature('line', 2), feature('point', 3), feature('route', 4)];
  const map = fakeMap(['point', 'line', 'route'], () => under);
  const e = move();
  featuresUnder(map, e, ['point']);
  featuresUnder(map, e, ['line', 'route']);
  assert.equal(map.queries.length, 2, 'a layer first asked within an event asks once more');
  const again = move();
  assert.deepEqual(
    featuresUnder(map, again, ['point']).map((f) => f.id),
    [1, 3],
  );
  assert.deepEqual(
    featuresUnder(map, again, ['line', 'route']).map((f) => f.id),
    [2, 4],
  );
  assert.deepEqual(
    featuresUnder(map, again, ['line']).map((f) => f.id),
    [2],
  );
  assert.equal(map.queries.length, 3, 'the next event: one query for all three callers');
  assert.deepEqual(map.queries[2], ['point', 'line', 'route']);
});

test('a layer not in the style has nothing under the mouse, and is not queried', () => {
  const map = fakeMap(['point'], () => [feature('point', 1)]);
  assert.deepEqual(featuresUnder(map, move(), ['gone']), []);
  assert.deepEqual(
    featuresUnder(map, move(), ['gone', 'point']).map((f) => f.id),
    [1],
  );
  assert.ok(map.queries.every((asked) => !asked.includes('gone')));
});

test('hoverLayer: enter as the mouse comes over the layer, leave as it goes or leaves the map', () => {
  let under = [];
  const map = fakeMap(['point'], () => under);
  const said = [];
  const undo = hoverLayer(
    map,
    'point',
    () => said.push('enter'),
    () => said.push('leave'),
  );
  map.fire('mousemove', move());
  under = [feature('point', 1)];
  map.fire('mousemove', move());
  map.fire('mousemove', move());
  under = [];
  map.fire('mousemove', move());
  map.fire('mouseout', move());
  under = [feature('point', 1)];
  map.fire('mousemove', move());
  map.fire('mouseout', move());
  map.fire('mouseout', move());
  assert.deepEqual(said, ['enter', 'leave', 'enter', 'leave']);
  undo();
  map.fire('mousemove', move());
  assert.equal(said.length, 4, 'nothing once undone');
});

test('hoverLayer with keep: a feature it drops is not under the mouse (a line an open trip hides)', () => {
  let under = [feature('route', 'other')];
  const map = fakeMap(['route'], () => under);
  const seen = [];
  const undo = hoverLayer(
    map,
    'route',
    () => seen.push('enter'),
    () => seen.push('leave'),
    (f) => f.id === 'trip',
  );
  map.fire('mousemove', move());
  assert.deepEqual(seen, [], 'over a hidden line only: no hand');
  under = [feature('route', 'other'), feature('route', 'trip')];
  map.fire('mousemove', move());
  under = [feature('route', 'other')];
  map.fire('mousemove', move());
  assert.deepEqual(seen, ['enter', 'leave'], 'onto the trip and off it again, onto a hidden one');
  undo();
});
