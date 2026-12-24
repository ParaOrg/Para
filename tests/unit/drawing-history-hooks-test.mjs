// The drawing's history as its hooks run it (src/features/studio/drawing/use-history.ts, inside
// useDrawing, and the gestures that record into it): Undo and Redo wait while a press holds the
// drawing; a step writes the drawing back in order; the router is asked again for a stretch Undo
// or Redo brought back while it waited, and an answer that came after an Undo is the one Redo
// brings back; a join undone lets the drawing join again; and a handle's drag, a point's
// double-click and a bend each record once, before their first change; and while a press holds
// the drawing, no delete runs either. history-test.mjs holds the stacks themselves.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/drawing-history-hooks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { curveSegment } from '../../src/features/studio/drawing/curves.ts';
import { handleFeatures } from '../../src/features/studio/drawing/draw-features.ts';
import { handleDragHandlers } from '../../src/features/studio/drawing/draw-handle-drag.ts';
import { lineBendHandlers } from '../../src/features/studio/drawing/draw-line-bend.ts';
import { penHandlers } from '../../src/features/studio/drawing/draw-pen.ts';
import { selectBoxHandlers } from '../../src/features/studio/drawing/draw-select-box.ts';
import { drawHandles } from '../../src/features/studio/drawing/held-handle.ts';
import { useDrawing } from '../../src/features/studio/drawing/use-drawing.ts';
import { useHistory } from '../../src/features/studio/drawing/use-history.ts';

// ------------------------------------------------------------ React in Node
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window ??= globalThis;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
// The window and the document, as event targets: the gestures listen on both.
const windowEvents = new EventTarget();
for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent'])
  globalThis[k] ??= windowEvents[k].bind(windowEvents);
globalThis.MouseEvent ??= class extends Event {};
// A finger's touch names its target, which the drawing checks is a node on the map.
globalThis.Node ??= class {};
const documentEvents = new EventTarget();
// The arrows draw in a frame of their own: none comes in Node.
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= noop;
const container = {
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  addEventListener: noop,
  removeEventListener: noop,
};
const doc = {
  nodeType: 9,
  addEventListener: documentEvents.addEventListener.bind(documentEvents),
  removeEventListener: documentEvents.removeEventListener.bind(documentEvents),
  dispatchEvent: documentEvents.dispatchEvent.bind(documentEvents),
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
globalThis.document ??= doc;
const { createRoot } = await import('react-dom/client');

/** Renders `useHook()` and hands back its latest result, read after each act. */
async function mount(useHook) {
  const out = {};
  function Probe() {
    out.now = useHook();
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  return {
    get now() {
      return out.now;
    },
    unmount: () => act(async () => root.unmount()),
  };
}

/** Waits for `isDone`, for up to `ms`. */
async function until(isDone, ms = 4000) {
  const end = Date.now() + ms;
  while (!isDone()) {
    if (Date.now() > end) throw new Error('timed out');
    await act(async () => new Promise((r) => setTimeout(r, 20)));
  }
}

// ---------------------------------------------------------- the router, stood in
/**
 * Each request the router gets, held until the test answers it: a road through each gap, by
 * way of a vertex off its middle, as OSRM's reply carries it.
 */
const asked = [];
globalThis.fetch = (url, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const points = decodeURIComponent(new URL(url).pathname.split('/').pop())
      .split(';')
      .map((p) => p.split(',').map(Number));
    const request = { points, settled: false };
    request.answer = () => {
      request.settled = true;
      const legs = points.slice(1).map((b, i) => {
        const a = points[i];
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.0005];
        return { steps: [{ name: 'Road', distance: 100, geometry: { coordinates: [a, mid, b] } }] };
      });
      resolve(new Response(JSON.stringify({ code: 'Ok', routes: [{ legs }] }), { status: 200 }));
    };
    signal?.addEventListener('abort', () => {
      request.settled = true;
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    });
    asked.push(request);
  });
const waiting = () => asked.filter((r) => !r.settled);

const A = [121.04, 14.7];
const B = [121.042, 14.7];
const C = [121.044, 14.7];

// ------------------------------------------------------------ useHistory alone
/** useHistory over refs of its own, each mutator logging what it wrote, in order. */
async function historyAlone() {
  const log = [];
  const refs = {
    points: { current: [A, B] },
    segments: { current: [{ snap: 'freehand', coordinates: [A, B] }] },
    join: { current: null },
    borrow: { current: null },
    pendingOut: { current: null },
    holding: { current: false },
    turned: { current: false },
  };
  const answer = { snap: 'snapped', coordinates: [A, [121.041, 14.701], B] };
  const actions = {
    writePoints: (pts) => {
      log.push('points');
      refs.points.current = pts;
      // As useDrawing's own does for a lone smooth point: the snapshot's handle must win.
      refs.pendingOut.current = { point: pts[0], out: [0, 0] };
    },
    writeSegments: (segs) => {
      log.push('segments');
      refs.segments.current = segs;
    },
    setBorrow: (b) => log.push(`borrow ${b?.directionId ?? null}`),
    settled: (segs) => segs.map((s) => (s === standIn ? answer : s)),
    resumeWaiting: () => log.push('resume'),
    setIsTurned: noop,
  };
  const standIn = { snap: 'snapped', coordinates: [A, B] };
  const hook = await mount(() => useHistory(refs, actions));
  return { hook, refs, log, standIn, answer };
}

test('Undo and Redo do nothing while a press holds the drawing, and the buttons rest', async () => {
  const { hook, refs } = await historyAlone();
  const before = refs.points.current;
  await act(async () => {
    hook.now.record();
    refs.points.current = [A, B, C];
  });
  await act(async () => hook.now.hold(true));
  assert.equal(hook.now.canUndo, false, 'Undo rests while held');
  await act(async () => hook.now.undo());
  assert.deepEqual(refs.points.current, [A, B, C], 'nothing undone mid-drag');
  await act(async () => hook.now.hold(false));
  assert.equal(hook.now.canUndo, true);
  await act(async () => hook.now.undo());
  assert.equal(refs.points.current, before);
  assert.equal(hook.now.canRedo, true);
  await act(async () => hook.now.hold(true));
  await act(async () => hook.now.redo());
  assert.equal(refs.points.current, before, 'nothing redone mid-drag');
  assert.equal(hook.now.canRedo, false, 'Redo rests while held');
  await hook.unmount();
});

test('a step writes back the borrow, the points, the segments with their answers, then the handle', async () => {
  const { hook, refs, log, standIn, answer } = await historyAlone();
  const pending = { point: B, out: [121.043, 14.701] };
  refs.segments.current = [standIn];
  refs.borrow.current = { directionId: 'saved', part: 'end' };
  refs.pendingOut.current = pending;
  await act(async () => {
    hook.now.record();
    refs.points.current = [A];
    refs.segments.current = [];
    refs.borrow.current = null;
    refs.pendingOut.current = null;
  });
  await act(async () => hook.now.undo());
  assert.deepEqual(log, ['borrow saved', 'points', 'segments', 'resume']);
  assert.equal(refs.segments.current[0], answer, 'the stand-in comes back as its road');
  assert.equal(refs.pendingOut.current, pending, "the handle is the snapshot's, after writePoints");
  assert.deepEqual(refs.borrow.current, { directionId: 'saved', part: 'end' });
  await hook.unmount();
});

// --------------------------------------------------------------- useDrawing
test('a stretch Undo took while it waited is asked for again when Redo brings it back', async () => {
  asked.length = 0;
  const d = await mount(() => useDrawing(null));
  await act(async () => d.now.start());
  await act(async () => void d.now.addPoint(A));
  await act(async () => void d.now.addPoint(B));
  await until(() => waiting().length === 1);
  await act(async () => d.now.undo());
  assert.equal(waiting().length, 0, 'the request is called off with its stand-in');
  await act(async () => d.now.redo());
  await until(() => waiting().length === 1, 3000);
  assert.equal(asked.length, 2, 'asked again');
  await act(async () => waiting()[0].answer());
  await until(() => d.now.segments[0]?.coordinates.length === 3);
  assert.equal(d.now.unresolved, false);
  await d.unmount();
});

test('an answer that came after an Undo is the road Redo brings back, unasked', async () => {
  asked.length = 0;
  const d = await mount(() => useDrawing(null));
  await act(async () => d.now.start());
  await act(async () => void d.now.addPoint(A));
  await act(async () => void d.now.addPoint(B));
  await until(() => waiting().length === 1);
  // A Draw point next: no request of its own, and the stand-in before it still waiting.
  await act(async () => d.now.setFreehand(true));
  await act(async () => void d.now.addPoint(C));
  await act(async () => d.now.undo());
  assert.equal(d.now.controlPoints.length, 2);
  assert.equal(waiting().length, 1, 'the stand-in is still on the line: its request stands');
  await act(async () => waiting()[0].answer());
  await until(() => d.now.segments[0]?.coordinates.length === 3);
  await act(async () => d.now.redo());
  assert.equal(d.now.controlPoints.length, 3);
  assert.equal(d.now.segments[0].coordinates.length, 3, 'the road, not the stand-in');
  assert.equal(d.now.unresolved, false);
  assert.equal(asked.length, 1, 'never asked twice');
  await d.unmount();
});

test('a join undone clears its borrow and lets the drawing join again', async () => {
  const d = await mount(() => useDrawing(null));
  await act(async () => d.now.start());
  // Draw: the gap to the join is bent, not routed.
  await act(async () => d.now.setFreehand(true));
  await act(async () => void d.now.addPoint(A));
  const saved = {
    id: 'saved',
    controlPoints: [
      [121.05, 14.7],
      [121.05, 14.71],
    ],
    segments: [
      {
        snap: 'snapped',
        coordinates: [
          [121.05, 14.7],
          [121.05, 14.705],
          [121.05, 14.71],
        ],
      },
    ],
  };
  let gate = d.now.joinGate();
  await act(async () => {
    assert.equal(d.now.connect(saved, [121.05, 14.703], false, gate.points), null);
  });
  assert.deepEqual(d.now.borrow, { directionId: 'saved', part: 'end' });
  assert.equal(d.now.joinGate().go, false, 'one join per drawing');
  await act(async () => d.now.undo());
  assert.equal(d.now.controlPoints.length, 1);
  assert.equal(d.now.borrow, null);
  gate = d.now.joinGate();
  assert.equal(gate.go, true, 'a join is allowed again');
  await d.unmount();
});

/** A line of three points drawn by hand, so that nothing is asked of the router. */
async function drawnByHand() {
  const d = await mount(() => useDrawing(null));
  await act(async () => d.now.start());
  await act(async () => d.now.setFreehand(true));
  for (const point of [A, B, C]) await act(async () => void d.now.addPoint(point));
  return d;
}

test('Reverse turns the line and its picked ends round in one step, which Undo and Redo take', async () => {
  const d = await drawnByHand();
  await act(async () => {
    d.now.pickEnd('start', 'tala');
    d.now.pickEnd('end', 'fairview');
    d.now.select(0);
  });
  await act(async () => d.now.reverse());
  assert.deepEqual(d.now.controlPoints, [C, B, A]);
  assert.deepEqual(d.now.line, [C, B, A]);
  assert.deepEqual(d.now.pickedEnds, { start: 'fairview', end: 'tala' });
  assert.deepEqual(d.now.selected, [2], 'the point selected is still the one selected');
  await act(async () => d.now.undo());
  assert.deepEqual(d.now.controlPoints, [A, B, C]);
  assert.deepEqual(d.now.pickedEnds, { start: 'tala', end: 'fairview' });
  await act(async () => d.now.redo());
  assert.deepEqual(d.now.pickedEnds, { start: 'fairview', end: 'tala' });
  // An end picked while the line is turned is the end it is picked for, turned back or not.
  await act(async () => d.now.pickEnd('start', 'lagro'));
  assert.deepEqual(d.now.pickedEnds, { start: 'lagro', end: 'tala' });
  await act(async () => d.now.undo());
  assert.deepEqual(d.now.pickedEnds, { start: 'tala', end: 'lagro' });
  // Another drawing starts with nothing picked.
  await act(async () => d.now.start());
  assert.deepEqual(d.now.pickedEnds, { start: null, end: null });
  await d.unmount();
});

test('a stretch still waiting for its road when the line is reversed gets it the new way round', async () => {
  asked.length = 0;
  const d = await mount(() => useDrawing(null));
  await act(async () => d.now.start());
  await act(async () => void d.now.addPoint(A));
  await act(async () => void d.now.addPoint(B));
  await until(() => waiting().length === 1);
  await act(async () => d.now.reverse());
  assert.equal(d.now.unresolved, true, 'still no road: it cannot be saved');
  await until(() => waiting().length === 1);
  assert.deepEqual(waiting()[0].points[0], B, 'asked for from its new start');
  await act(async () => waiting()[0].answer());
  await until(() => d.now.segments[0]?.coordinates.length === 3);
  assert.equal(d.now.unresolved, false);
  await d.unmount();
});

test('several stretches change in one step, and the ones that already run that way are left', async () => {
  asked.length = 0;
  const d = await drawnByHand();
  const before = d.now.segments;
  await act(async () => void d.now.setStretches([0, 1], 'freehand'));
  assert.equal(d.now.segments, before, 'nothing to change is no edit');
  await act(async () => void d.now.setStretches([0, 1], 'snapped'));
  await until(() => waiting().length === 1);
  assert.equal(waiting()[0].points.length, 3, 'side by side, one request');
  await act(async () => waiting()[0].answer());
  await until(() => !d.now.unresolved);
  await act(async () => void d.now.setStretches([1], 'freehand'));
  assert.deepEqual(
    d.now.segments.map((s) => s.snap),
    ['snapped', 'freehand'],
  );
  await act(async () => d.now.undo());
  await act(async () => d.now.undo());
  assert.deepEqual(
    d.now.segments.map((s) => s.snap),
    ['freehand', 'freehand'],
  );
  await d.unmount();
});

// ------------------------------------------------------------------ gestures
/** A map that keeps its listeners for the test to call, and finds nothing under a pixel. */
function fakeMap() {
  const on = new Map();
  return {
    on: (type, layerOrFn, fn) => on.set(type, fn ?? layerOrFn),
    once: noop,
    off: noop,
    fire: (type, e) => on.get(type)?.(e),
    queryRenderedFeatures: () => [],
    getLayer: () => undefined,
    getSource: () => undefined,
    addSource: noop,
    addLayer: noop,
    project: () => ({ x: 0, y: 0 }),
    dragPan: { enable: noop, disable: noop },
  };
}

/** A gesture's context over a three-point Draw curve, logging what it records and reshapes. */
function gestureContext() {
  const points = [A, B, C];
  const segments = [
    curveSegment(A, B, [121.0405, 14.701], [121.0415, 14.701]),
    curveSegment(B, C, [121.0425, 14.699], [121.0435, 14.699]),
  ];
  const log = [];
  const map = fakeMap();
  const refs = {
    points: { current: points },
    segments: { current: segments },
    area: { current: null },
    moving: { current: false },
    freehand: { current: true },
    picking: { current: null },
    join: { current: null },
    pendingOut: { current: null },
  };
  const ctx = {
    map,
    canvas: { style: {} },
    refs,
    actions: {
      record: () => log.push('record'),
      reshape: (next) => {
        log.push('reshape');
        refs.segments.current = [...next];
      },
      hold: (isHeld) => log.push(isHeld ? 'hold' : 'let go'),
      addSmoothPoint: async () => log.push('smooth point'),
      selectAlso: () => log.push('select'),
    },
    pan: { isSpaceHeld: false },
    drag: { idx: null, moved: false },
    echo: { until: 0, lastTouchEnd: 0 },
  };
  return { ctx, map, log, segments };
}

const mouse = (x, y, more = {}, keys = {}) => ({
  point: { x, y },
  lngLat: { lng: 121.0415 + x / 1e5, lat: 14.701 + y / 1e5 },
  originalEvent: {
    button: 0,
    buttons: 1,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    clientX: x,
    clientY: y,
    ...keys,
  },
  preventDefault: noop,
  ...more,
});

/** The mouse let go, wherever it is: every gesture listens for it on the document. */
const release = () => doc.dispatchEvent(new globalThis.MouseEvent('mouseup'));

test("a handle's drag records once, past a wobble, before its first reshape", () => {
  const { ctx, map, log } = gestureContext();
  handleDragHandlers(ctx).attach('draw-handle-dots');
  map.fire('mousedown', mouse(100, 100, { features: [{ properties: { seg: 0, end: 1 } }] }));
  map.fire('mousemove', mouse(101, 100));
  assert.deepEqual(log, ['hold'], 'a wobble under DRAG_PX records and moves nothing');
  map.fire('mousemove', mouse(110, 100));
  map.fire('mousemove', mouse(120, 100));
  release();
  assert.deepEqual(log, ['hold', 'record', 'reshape', 'reshape', 'let go']);
});

// No layer's filter changes: changing one makes the map lay the handles' tiles out again from the
// data they already hold, which can race the drag's last setData and leave a dot drawn where it no
// longer is, so the next press finds only the line. The held handle is marked in the data instead.
test("a handle's press marks it held in the handles' data, and every let-go unmarks it; no filter changes", () => {
  const { ctx, map } = gestureContext();
  const written = [];
  const source = { type: 'geojson', setData: (data) => written.push(data) };
  const filtered = [];
  map.getSource = () => source;
  map.getLayer = () => ({});
  map.setFilter = (layer) => filtered.push(layer);
  const points = ctx.refs.points.current;
  drawHandles(map, handleFeatures(ctx.refs.segments.current, points, null, [1], null));
  const detach = handleDragHandlers(ctx).attach('draw-handle-dots');
  const press = () =>
    map.fire('mousedown', mouse(100, 100, { features: [{ properties: { seg: 0, end: 1 } }] }));
  // A drag, a press let go unmoved, and a press the drawing ends under.
  press();
  map.fire('mousemove', mouse(120, 100));
  release();
  press();
  release();
  press();
  detach();
  const held = written.map((data) =>
    data.features
      .filter((f) => f.properties.held && f.geometry.type === 'Point')
      .map((f) => `${f.properties.seg}/${f.properties.end}`)
      .join(),
  );
  assert.deepEqual(held, ['', '0/1', '', '0/1', '', '0/1', '']);
  assert.deepEqual(filtered, [], 'no layer filtered');
});

test("a point's double-click records once when it changes the curve", () => {
  const { ctx, map, log, segments } = gestureContext();
  handleDragHandlers(ctx).attach('draw-handle-dots');
  map.fire('dblclick', mouse(0, 0, { features: [{ properties: { index: 1 } }] }));
  assert.deepEqual(log, ['record', 'reshape']);
  assert.notEqual(ctx.refs.segments.current, segments);
});

test('a bend records once, on its first move past a wobble', () => {
  const { ctx, map, log } = gestureContext();
  lineBendHandlers(ctx).attach();
  // Pressed on the stretch, where the fake map draws it: every point projects to the top left.
  map.fire('mousedown', mouse(0, 0, { features: [{ properties: { index: 0 } }] }));
  map.fire('mousemove', mouse(1, 0));
  map.fire('mousemove', mouse(10, 0));
  map.fire('mousemove', mouse(20, 0));
  release();
  assert.deepEqual(log, ['hold', 'record', 'reshape', 'reshape', 'let go']);
});

test("the pen's press holds the drawing, and its release lets go", () => {
  const { ctx, map, log } = gestureContext();
  const detach = penHandlers(ctx).attach();
  map.fire('mousedown', mouse(100, 100));
  release();
  assert.deepEqual(log, ['hold', 'let go'], 'a press let go unmoved is a click, placing nothing');
  detach();
});

test("the box's press holds the drawing, and its release lets go", () => {
  const { ctx, map, log } = gestureContext();
  const detach = selectBoxHandlers(ctx).attach();
  map.fire('mousedown', mouse(100, 100, {}, { ctrlKey: true }));
  release();
  // A quiet map puts the pressed corner at its top left: the box was drawn, and selects.
  assert.deepEqual(log, ['hold', 'let go', 'select']);
  detach();
});

test("with Ctrl or ⌘ held, no press is a handle's drag, a bend or a pen's point", () => {
  for (const keys of [{ ctrlKey: true }, { metaKey: true }]) {
    const { ctx, map, log } = gestureContext();
    const detach = [
      handleDragHandlers(ctx).attach('draw-handle-dots'),
      lineBendHandlers(ctx).attach(),
      penHandlers(ctx).attach(),
    ];
    map.fire(
      'mousedown',
      mouse(100, 100, { features: [{ properties: { seg: 0, end: 1 } }] }, keys),
    );
    assert.deepEqual(log, [], JSON.stringify(keys));
    for (const off of detach) off();
  }
});

// ------------------------------------------------- a press holds the drawing
/**
 * A map that answers useDrawing's every call: each source a GeoJSON one, every drawing layer
 * there, nothing under a pixel; its listeners kept, by event and layer, for the test to fire.
 */
function quietMap() {
  const listeners = new Map();
  // The map's own element: a pointer cancelled on it is the press holding the map.
  const mapContainer = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    contains: () => true,
  });
  // Every listener for an event, in the order bound: several of the drawing's parts share one.
  const keep = (type, layerOrFn, fn) => {
    const key = typeof layerOrFn === 'string' ? `${type} ${layerOrFn}` : type;
    listeners.set(key, [...(listeners.get(key) ?? []), fn ?? layerOrFn]);
  };
  const switchable = { enable: noop, disable: noop };
  const known = {
    on: keep,
    once: keep,
    off: (type, layerOrFn, fn) => {
      const key = typeof layerOrFn === 'string' ? `${type} ${layerOrFn}` : type;
      const gone = fn ?? layerOrFn;
      listeners.set(
        key,
        (listeners.get(key) ?? []).filter((f) => f !== gone),
      );
    },
    fire: (key, e) => (listeners.get(key) ?? []).forEach((f) => f(e)),
    getSource: () => ({ type: 'geojson', setData: noop }),
    getLayer: () => ({}),
    hasImage: () => true,
    queryRenderedFeatures: () => [],
    project: () => ({ x: 0, y: 0 }),
    getZoom: () => 15,
    getBounds: () => ({
      getWest: () => 121,
      getEast: () => 121.1,
      getSouth: () => 14.6,
      getNorth: () => 14.8,
    }),
    getCanvas: () => ({ style: { setProperty: noop, removeProperty: noop } }),
    getCanvasContainer: () => mapContainer,
    dragPan: switchable,
    boxZoom: switchable,
    doubleClickZoom: switchable,
  };
  known.container = mapContainer;
  return new Proxy(known, { get: (target, key) => (key in target ? target[key] : noop) });
}

/** A drawing of three Draw points, by useDrawing over a quiet map. */
async function drawnOnQuietMap() {
  const map = quietMap();
  const d = await mount(() => useDrawing(map));
  await act(async () => d.now.start());
  await act(async () => d.now.setFreehand(true));
  for (const p of [A, B, C]) await act(async () => void d.now.addPoint(p));
  return { map, d };
}

/** A mouse's press on point `index`, `keys` held. */
const pressPoint = (map, index, keys = {}) =>
  act(async () =>
    map.fire(
      'mousedown draw-point-dots',
      mouse(0, 0, { features: [{ properties: { index } }] }, keys),
    ),
  );

/** One finger on the map at its top left, where every point of a quiet map projects. */
const finger = (fingers) => ({
  point: { x: 0, y: 0 },
  originalEvent: {
    touches: fingers ? [{ target: new globalThis.Node(), clientX: 0, clientY: 0 }] : [],
  },
});

test('while a press holds a point, no delete runs, by key, bar or right-click, and no Undo', async () => {
  const map = quietMap();
  const d = await mount(() => useDrawing(map));
  await act(async () => d.now.start());
  await act(async () => d.now.setFreehand(true));
  for (const p of [A, B, C]) await act(async () => void d.now.addPoint(p));
  const drawn = d.now.controlPoints;
  // The mouse presses point 1, and holds it.
  await act(async () =>
    map.fire(
      'mousedown draw-point-dots',
      mouse(0, 0, { features: [{ properties: { index: 1 } }] }),
    ),
  );
  assert.equal(d.now.canUndo, false, 'Undo rests while held');
  await act(async () => {
    d.now.select(1);
    d.now.deleteSelected();
    void d.now.deletePoint(0);
    d.now.undo();
  });
  assert.equal(d.now.controlPoints, drawn, 'nothing deleted, nothing undone, mid-press');
  assert.equal(d.now.canPutBack, false, 'and nothing offered to put back');
  // Let go: every one of them works again.
  await act(async () => map.fire('mouseup', {}));
  assert.equal(d.now.canUndo, true);
  await act(async () => void d.now.deletePoint(0));
  assert.equal(d.now.controlPoints.length, 2);
  await act(async () => d.now.undo());
  assert.equal(d.now.controlPoints, drawn);
  await d.unmount();
});

test('a press the window lost lets go: Undo and Delete come back without a release', async () => {
  const map = quietMap();
  const d = await mount(() => useDrawing(map));
  await act(async () => d.now.start());
  await act(async () => d.now.setFreehand(true));
  for (const p of [A, B, C]) await act(async () => void d.now.addPoint(p));
  await act(async () =>
    map.fire(
      'mousedown draw-point-dots',
      mouse(0, 0, { features: [{ properties: { index: 1 } }] }),
    ),
  );
  assert.equal(d.now.canUndo, false, 'held');
  // A dialog or another window takes the page's focus; the mouse's release never comes to it.
  await act(async () => globalThis.dispatchEvent(new Event('blur')));
  assert.equal(d.now.canUndo, true, 'let go');
  await act(async () => void d.now.deletePoint(0));
  assert.equal(d.now.controlPoints.length, 2);
  await act(async () => d.now.undo());
  assert.equal(d.now.controlPoints.length, 3);
  await d.unmount();
});

test("a Mac's Ctrl+click on a point is its right-click: no hold, so the point is deleted", async () => {
  // A Mac's keyboard: there, Ctrl is no selection key (isToggleKey), only the right-click's.
  const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)' },
    configurable: true,
  });
  const { map, d } = await drawnOnQuietMap();
  await pressPoint(map, 1, { ctrlKey: true });
  if (real) Object.defineProperty(globalThis, 'navigator', real);
  assert.equal(d.now.canUndo, true, 'nothing held');
  await act(async () =>
    map.fire('contextmenu draw-point-dots', {
      point: { x: 0, y: 0 },
      features: [{ properties: { index: 1 } }],
      preventDefault: noop,
    }),
  );
  assert.equal(d.now.controlPoints.length, 2);
  await d.unmount();
});

test('a finger on a point holds the drawing until it lifts, or the touch is cancelled', async () => {
  const { map, d } = await drawnOnQuietMap();
  await act(async () => map.fire('touchstart', finger(true)));
  assert.equal(d.now.canUndo, false, 'held');
  await act(async () => map.fire('touchend', finger(false)));
  assert.equal(d.now.canUndo, true, 'lifted');
  await act(async () => map.fire('touchstart', finger(true)));
  await act(async () => map.fire('touchcancel', finger(false)));
  assert.equal(d.now.canUndo, true, 'cancelled');
  await d.unmount();
});

test('a pointer cancelled off the map keeps the hold; one on the map lets it go', async () => {
  const { map, d } = await drawnOnQuietMap();
  await act(async () => map.fire('touchstart', finger(true)));
  await act(async () => doc.dispatchEvent(new Event('pointercancel')));
  assert.equal(d.now.canUndo, false, 'a thumb on a panel is not the finger on the point');
  await act(async () => map.container.dispatchEvent(new Event('pointercancel')));
  assert.equal(d.now.canUndo, true);
  await d.unmount();
});

test('a drawing ended mid-press lets go: the next drawing can Undo', async () => {
  const { map, d } = await drawnOnQuietMap();
  await pressPoint(map, 1);
  assert.equal(d.now.canUndo, false);
  await act(async () => d.now.cancel());
  await act(async () => d.now.start());
  await act(async () => d.now.setFreehand(true));
  await act(async () => void d.now.addPoint(A));
  assert.equal(d.now.canUndo, true);
  await d.unmount();
});

test("the bar's Put back and a stretch's toggle wait for a press; the offer stays", async () => {
  const { map, d } = await drawnOnQuietMap();
  await act(async () => {
    d.now.select(1);
    d.now.deleteSelected();
  });
  assert.equal(d.now.canPutBack, true);
  const segments = d.now.segments;
  await pressPoint(map, 0);
  await act(async () => {
    d.now.putBack();
    void d.now.toggleSegment(0);
  });
  assert.equal(d.now.controlPoints.length, 2, 'nothing put back mid-press');
  assert.equal(d.now.segments, segments, 'no stretch toggled mid-press');
  // Let go: the offer is still there, and both work.
  await act(async () => map.fire('mouseup', {}));
  assert.equal(d.now.canPutBack, true, 'the offer stayed');
  await act(async () => d.now.putBack());
  assert.equal(d.now.controlPoints.length, 3);
  assert.equal(d.now.canPutBack, false);
  await act(async () => void d.now.toggleSegment(0));
  assert.equal(d.now.segments[0].snap, 'snapped');
  await d.unmount();
});
