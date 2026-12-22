// What a tap lands on (src/features/routes/map/tap.ts), asked of the map once a tap
// (the cheap-phone plan, step 7, 2026-10-04): both hooks hear the map's one
// click (routeTaps, hotspotTaps) and ask the same question, so the second takes
// the first's answer, kept on the browser's event, or without one on the
// point MapLibre made for the listeners. Against a stand-in map that counts
// its queries. And the hand over a line or a box bound only where a pointer
// can hover, from when one can (bindHover; the taps review, 2026-10-05),
// against a stand-in map that keeps its listeners and a stand-in
// matchMedia. Last, the taps the public map holds over a trip (held-taps.ts), through the hooks
// themselves, in real React on a stand-in map.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tap-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import {
  ROUTES_HIT_LAYER,
  HOTSPOTS_FILL_LAYER,
  bindHover,
  resolveTap,
  tapBox,
  tapTargets,
} from '../../src/features/routes/map/tap.ts';
import { useEmptyMapTap } from '../../src/features/routes/map/use-empty-map-tap.ts';
import { useHotspotTaps } from '../../src/features/routes/map/use-hotspot-taps.ts';
import { useOthersHidden } from '../../src/features/routes/map/use-others-hidden.ts';
import { useRouteTaps } from '../../src/features/routes/map/use-route-taps.ts';

/**
 * A map with the two hit layers: `under` gives, for a layer, what a query
 * there finds — `inside` for the one-pixel ask inside a box, the layer's id
 * for the tap's box. Every query is counted in `asked`, as [layer, a point
 * or a box].
 */
function standIn(under) {
  const asked = [];
  return {
    asked,
    getLayer: (id) => (id === ROUTES_HIT_LAYER || id === HOTSPOTS_FILL_LAYER ? { id } : undefined),
    queryRenderedFeatures(where, { layers }) {
      asked.push([layers[0], Array.isArray(where[0]) ? 'box' : 'point']);
      const found = under[Array.isArray(where[0]) ? layers[0] : 'inside'] ?? [];
      return found.map((properties) => ({ properties }));
    },
  };
}

/** A finger's click, as a browser makes it: a PointerEvent's pointerType. */
const touch = () => ({ type: 'click', pointerType: 'touch' });

test("a tap's answer is asked of the map once, and the other hook takes it", () => {
  const map = standIn({
    [ROUTES_HIT_LAYER]: [
      { id: 'a-out', routeId: 'a' },
      { id: 'a-out', routeId: 'a' },
    ],
  });
  const event = touch();
  const point = { x: 100, y: 200 };
  const first = tapTargets(map, point, event);
  // Inside a box (none here), then the routes in the finger's box.
  assert.deepEqual(map.asked, [
    [HOTSPOTS_FILL_LAYER, 'point'],
    [ROUTES_HIT_LAYER, 'box'],
  ]);
  assert.deepEqual(first, { routeIds: ['a-out'], routeKeys: ['a'], hotspotIds: [] });
  const second = tapTargets(map, point, event);
  assert.equal(map.asked.length, 2, 'the second hook asks nothing');
  assert.equal(second, first, 'and has the same answer');
  assert.deepEqual(resolveTap(second), { kind: 'route', routeIds: ['a-out'] });
});

test('the next tap is asked afresh, even on the same spot', () => {
  const map = standIn({ [HOTSPOTS_FILL_LAYER]: [{ id: 's1' }] });
  const point = { x: 10, y: 10 };
  // Near a box, a finger's width off its edge: all three questions.
  assert.deepEqual(tapTargets(map, point, touch()), {
    routeIds: [],
    routeKeys: [],
    hotspotIds: ['s1'],
  });
  assert.equal(map.asked.length, 3);
  tapTargets(map, point, touch());
  assert.equal(map.asked.length, 6);
});

test("without the browser's event, the answer is kept on MapLibre's point, the one every listener gets", () => {
  const map = standIn({ inside: [{ id: 's1' }, { id: 's2' }, { id: 's1' }] });
  const point = { x: 5, y: 6 };
  assert.deepEqual(tapTargets(map, point), {
    routeIds: [],
    routeKeys: [],
    hotspotIds: ['s1', 's2'],
  });
  assert.equal(map.asked.length, 1, 'inside a box: one question');
  tapTargets(map, point);
  assert.equal(map.asked.length, 1, 'the same point: kept');
  tapTargets(map, { x: 5, y: 6 });
  assert.equal(map.asked.length, 2, 'another point where that one was: asked again');
});

test('an answer is kept for its own map and its own point only', () => {
  const under = { [ROUTES_HIT_LAYER]: [{ id: 'b-back', routeId: 'b' }] };
  const [one, two] = [standIn(under), standIn(under)];
  const event = touch();
  tapTargets(one, { x: 1, y: 1 }, event);
  tapTargets(two, { x: 1, y: 1 }, event);
  assert.equal(two.asked.length, 2, 'another map asks for itself');
  tapTargets(one, { x: 2, y: 1 }, event);
  assert.equal(one.asked.length, 4, 'another point on the same event asks again');
  // The last asked is the one kept: the event's first point is asked again too.
  tapTargets(one, { x: 1, y: 1 }, event);
  assert.equal(one.asked.length, 6);
});

test("the box is a finger's or a mouse's, by the event's pointer", () => {
  assert.deepEqual(tapBox({ x: 100, y: 100 }, { pointerType: 'touch' }), [
    [80, 80],
    [120, 120],
  ]);
  assert.deepEqual(tapBox({ x: 100, y: 100 }, { pointerType: 'mouse' }), [
    [95, 95],
    [105, 105],
  ]);
});

/**
 * The page's '(any-hover: hover)', as a stand-in MediaQueryList: `heard`
 * holds its 'change' listeners, and `change(to)` is a pointer that can hover
 * coming (true) or going (false). Set as window.matchMedia's answer until
 * `restore`.
 */
function hoverQuery(matches) {
  const heard = new Set();
  const asked = [];
  const query = {
    heard,
    asked,
    get matches() {
      return matches;
    },
    addEventListener: (type, f) => type === 'change' && heard.add(f),
    removeEventListener: (type, f) => type === 'change' && heard.delete(f),
    change(to) {
      matches = to;
      for (const f of [...heard]) f({ matches: to, media: '(any-hover: hover)' });
    },
  };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = { matchMedia: (q) => (asked.push(q), query) };
  query.restore = () =>
    had ? Object.defineProperty(globalThis, 'window', had) : delete globalThis.window;
  return query;
}

/** A map that keeps the listeners bound to it, by event, with `under` the layer the mouse is over. */
function listeningMap() {
  const bound = [];
  const map = {
    bound,
    under: null,
    getLayer: (id) => ({ id }),
    queryRenderedFeatures: (_point, { layers }) =>
      layers.includes(map.under) ? [{ layer: { id: map.under } }] : [],
    on: (type, f) => bound.push([type, f]),
    off(type, f) {
      const at = bound.findIndex((b) => b[0] === type && b[1] === f);
      if (at >= 0) bound.splice(at, 1);
    },
  };
  return map;
}

let said = [];
const enter = () => said.push('enter');
const leave = () => said.push('leave');
/** The listeners bound (hover-query.ts, hoverLayer): the move that reads what is under the mouse, and the mouse leaving the map. */
const pair = (map) => map.bound.map(([type]) => type);
const PAIR = ['mousemove', 'mouseout'];
/** What the hand says as the mouse moves over `layer`, then over another layer, on a bound map. */
const handOver = (map, layer) => {
  said = [];
  const move = () => {
    const e = { originalEvent: {}, point: { x: 0, y: 0 } };
    for (const [type, f] of map.bound) if (type === 'mousemove') f(e);
  };
  map.under = 'another layer';
  move();
  map.under = layer;
  move();
  map.under = 'another layer';
  move();
  return said;
};

test('where a pointer can hover as the hook binds, the hand is bound at once and undone with the hook', () => {
  const query = hoverQuery(true);
  try {
    const map = listeningMap();
    const undo = bindHover(map, ROUTES_HIT_LAYER, enter, leave);
    assert.deepEqual(query.asked, ['(any-hover: hover)']);
    assert.deepEqual(pair(map), PAIR);
    assert.deepEqual(handOver(map, ROUTES_HIT_LAYER), ['enter', 'leave'], 'its own layer only');
    assert.equal(query.heard.size, 0, 'nothing left to wait for');
    undo();
    assert.deepEqual(map.bound, []);
  } finally {
    query.restore();
  }
});

test('a phone binds no hand, until a pointer that can hover comes; then it is bound, and kept should it go', () => {
  const query = hoverQuery(false);
  try {
    const map = listeningMap();
    const undo = bindHover(map, HOTSPOTS_FILL_LAYER, enter, leave);
    assert.deepEqual(map.bound, [], 'a finger: no pair, so no query of the map as it moves');
    assert.equal(query.heard.size, 1);
    // A mouse paired, or a keyboard with a trackpad attached, mid-visit.
    query.change(true);
    assert.deepEqual(pair(map), PAIR);
    assert.equal(query.heard.size, 0, 'bound once, no longer listening');
    // Gone again: the pair stays, as before step 7, so a hand left showing
    // is taken off by the next pointer's first move off the box.
    query.change(false);
    assert.deepEqual(pair(map), PAIR, 'kept');
    query.change(true);
    assert.deepEqual(pair(map), PAIR, 'still the one pair');
    assert.deepEqual(handOver(map, HOTSPOTS_FILL_LAYER), ['enter', 'leave']);
    undo();
    assert.deepEqual(map.bound, []);
  } finally {
    query.restore();
  }
});

test('a hook undone before any pointer could hover binds nothing, then or later', () => {
  const query = hoverQuery(false);
  try {
    const map = listeningMap();
    bindHover(map, ROUTES_HIT_LAYER, enter, leave)();
    assert.equal(query.heard.size, 0, 'no longer listening');
    query.change(true);
    assert.deepEqual(map.bound, []);
  } finally {
    query.restore();
  }
});

test('without matchMedia the hand is bound at once, as on every device before step 7', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = {};
  try {
    const map = listeningMap();
    const undo = bindHover(map, ROUTES_HIT_LAYER, enter, leave);
    assert.deepEqual(pair(map), PAIR);
    undo();
    assert.deepEqual(map.bound, []);
  } finally {
    had ? Object.defineProperty(globalThis, 'window', had) : delete globalThis.window;
  }
});

// ------------------------------------------------------------ held taps, through the hooks
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window ??= globalThis;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
const container = {
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  addEventListener: noop,
  removeEventListener: noop,
};
globalThis.document ??= {
  nodeType: 9,
  addEventListener: noop,
  removeEventListener: noop,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = globalThis.document;
const { createRoot } = await import('react-dom/client');

const TRIP = { id: 'trip-out', routeId: 'trip' };
const OTHER = { id: 'other-out', routeId: 'other' };
/** Where a finger lands: the trip's own line, another route's, a hotspot's box, the empty map. */
const SPOTS = {
  'its own line': { [ROUTES_HIT_LAYER]: [TRIP] },
  "another route's line": { [ROUTES_HIT_LAYER]: [OTHER] },
  'a hotspot': { inside: [{ id: 's1' }] },
  'the empty map': {},
};

/**
 * The public map's taps, the hooks that answer them bound as the page binds them, to one map: a
 * list stands behind the open trip. `tap(spot)` gives what the tap changed, as [what, to what].
 */
async function publicMap() {
  let under = {};
  let said = [];
  const says =
    (what) =>
    (...to) =>
      void said.push([what, ...to]);
  const clicks = new Set();
  const map = {
    getLayer: (id) => ({ id }),
    getCanvas: () => ({ style: {} }),
    getPaintProperty: () => 1,
    setPaintProperty: noop,
    queryRenderedFeatures: (where, { layers }) =>
      (under[Array.isArray(where[0]) ? layers[0] : 'inside'] ?? []).map((properties) => ({
        properties,
      })),
    on: (type, f) => type === 'click' && clicks.add(f),
    off: (type, f) => type === 'click' && clicks.delete(f),
  };
  const drawing = { current: false };
  const routes = new Map([TRIP, OTHER].map((v) => [v.id, v]));
  const routesRead = {
    drawing,
    byId: { current: routes },
    shown: { current: [TRIP.id] },
    back: { current: false },
  };
  const routesSet = {
    highlight: says('highlight'),
    selectedId: says('trip'),
    candidates: (c) => (says('list')(c.length), () => false),
    back: says('way round'),
    listing: says('listing'),
  };
  const hotspotsRead = { drawing, byId: { current: new Map() } };
  const hotspotsSet = { selectedId: says('place'), candidates: says('places') };
  const Page = ({ isTripOpen, isTripBehind }) => {
    useOthersHidden(map, isTripOpen, isTripBehind);
    useRouteTaps(map, routesRead, routesSet);
    useHotspotTaps(map, hotspotsRead, hotspotsSet, true);
    useEmptyMapTap(map, isTripOpen || isTripBehind ? says('empty tap') : null);
    return null;
  };
  const query = hoverQuery(false);
  const root = createRoot({ ...container });
  const show = (cards) =>
    act(async () => root.render(h(Page, { isTripOpen: false, isTripBehind: false, ...cards })));
  await show({});
  return {
    show,
    tap: async (spot) => {
      [under, said] = [SPOTS[spot], []];
      const point = { x: 100, y: 100 };
      await act(async () => {
        for (const f of clicks) f({ point, originalEvent: touch() });
      });
      return said;
    },
    done: async () => {
      await act(async () => root.unmount());
      query.restore();
    },
  };
}

test('over an open trip a tap answers nothing, wherever it lands: the trip and what it goes back to stay', async () => {
  const map = await publicMap();
  try {
    await map.show({ isTripOpen: true });
    for (const spot of Object.keys(SPOTS)) assert.deepEqual(await map.tap(spot), [], spot);
  } finally {
    await map.done();
  }
});

test("with the trip behind a place's card, a tap closes that card wherever it lands, and opens nothing", async () => {
  const map = await publicMap();
  try {
    await map.show({ isTripBehind: true });
    for (const spot of Object.keys(SPOTS))
      assert.deepEqual(await map.tap(spot), [['empty tap']], spot);
  } finally {
    await map.done();
  }
});

test('the trip left, the map answers its taps again', async () => {
  const map = await publicMap();
  try {
    await map.show({ isTripOpen: true });
    await map.show({});
    const opened = async (spot) => (await map.tap(spot)).filter(([, to]) => typeof to === 'string');
    assert.deepEqual(await opened("another route's line"), [['trip', OTHER.id]]);
    assert.deepEqual(await opened('a hotspot'), [['place', 's1']]);
  } finally {
    await map.done();
  }
});
