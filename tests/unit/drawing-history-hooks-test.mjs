// The drawing's history as its hooks run it (src/features/studio/drawing/use-history.ts, inside
// useDrawing, and the gestures that record into it): Undo and Redo wait while a press holds the
// drawing; a step writes the drawing back in order; the router is asked again for a stretch Undo
// or Redo brought back while it waited, and an answer that came after an Undo is the one Redo
// brings back; a join undone lets the drawing join again; and a handle's drag, a point's
// double-click and a bend each record once, before their first change; and while a press holds
// the drawing, no delete runs either. A station's entry points are edits of the same history.
// history-test.mjs holds the stacks themselves.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/drawing-history-hooks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { curveSegment } from '../../src/features/studio/drawing/curves.ts';
import { handleFeatures } from '../../src/features/studio/drawing/handle-features.ts';
import { handleDragHandlers } from '../../src/features/studio/drawing/draw-handle-drag.ts';
import { lineBendHandlers } from '../../src/features/studio/drawing/draw-line-bend.ts';
import { penHandlers } from '../../src/features/studio/drawing/draw-pen.ts';
import { selectBoxHandlers } from '../../src/features/studio/drawing/draw-select-box.ts';
import { drawHandles } from '../../src/features/studio/drawing/held-handle.ts';
import { useDrawing } from '../../src/features/studio/drawing/use-drawing.ts';
import { stationOf } from '../../src/features/studio/drawing/station-entry-points.ts';
import { useMarkDrag } from '../../src/features/studio/drawing/use-mark-drag.ts';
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
    station: { current: null },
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

// ------------------------------------------------------- a station's entry points
/** MRT-3's sample station, 60 m square, open with the entry points given; a page to focus on. */
async function stationDrawn(entryPoints = [], map = null) {
  const [x, y] = [121.05, 14.65];
  const d = await mount(() => useDrawing(map));
  const ring = [
    [x - 0.0003, y - 0.0003],
    [x + 0.0003, y - 0.0003],
    [x + 0.0003, y + 0.0003],
    [x - 0.0003, y + 0.0003],
  ];
  const station = stationOf({ line: 'MRT-3', entryPoints });
  await act(async () => d.now.loadArea('hintuan', 's1', ring, { station }));
  const ids = () => d.now.entryPoints.station.points.map((p) => p.id);
  const bounds = () => d.now.entryPoints.station.points.map((p) => p.bound);
  return { d, ids, bounds, middle: [x, y] };
}
/** The page's elements by id, only those `shown` there; `focused` is the last to take the focus. */
const page = { shown: () => true, focused: null };
doc.getElementById = (id) =>
  page.shown(id)
    ? {
        focus() {
          doc.activeElement = this;
          page.focused = id;
        },
        // A sign or a row names its entry point, as the page's do.
        closest: () => ({
          dataset: { entryPoint: /^entry-point-(?:mark|row)-(.*)$/.exec(id)?.[1] },
        }),
      }
    : null;

test('corners and entry points undo and redo in the one order they were made', async () => {
  const { d, ids, bounds } = await stationDrawn();
  assert.equal(d.now.canUndo, false, 'a box opened has nothing to undo');
  await act(async () => d.now.entryPoints.addAtMiddle());
  const [id] = ids();
  assert.equal(d.now.entryPoints.selectedId, id, 'the new one is selected');
  await act(async () => void d.now.addPoint([121.0498, 14.65]));
  await act(async () => d.now.entryPoints.setBound(id, 'Northbound'));
  await act(async () => d.now.entryPoints.remove(id));
  assert.equal(d.now.entryPoints.selectedId, null, 'none selected once it is gone');

  await act(async () => d.now.undo());
  assert.deepEqual(bounds(), ['Northbound']);
  await act(async () => d.now.undo());
  assert.deepEqual([bounds(), d.now.controlPoints.length], [['Both'], 5]);
  await act(async () => d.now.undo());
  assert.deepEqual([bounds(), d.now.controlPoints.length], [['Both'], 4]);
  await act(async () => d.now.undo());
  assert.deepEqual(bounds(), []);
  for (let i = 0; i < 3; i++) await act(async () => d.now.redo());
  assert.deepEqual(ids(), [id], 'the very one, brought back');
  assert.deepEqual(bounds(), ['Northbound']);
  await d.unmount();
});

test('a held arrow key is one step to undo, and each press its own', async () => {
  const { d, ids, middle } = await stationDrawn();
  await act(async () => d.now.entryPoints.addAtMiddle());
  const at = () => d.now.entryPoints.station.points[0].at;
  const start = at();
  const step = (isRepeat) => act(async () => d.now.entryPoints.step(ids()[0], 0, 1, isRepeat));
  await step(false);
  const once = at();
  await step(false);
  for (let i = 0; i < 20; i++) await step(true);
  assert.ok(Math.abs((at()[1] - middle[1]) * 111_195 - 22) < 0.01, 'each step is 1 m');
  await act(async () => d.now.undo());
  assert.deepEqual(at(), once, 'the hold undone whole');
  await act(async () => d.now.undo());
  assert.deepEqual(at(), start);
  await d.unmount();
});

test('a held arrow key is read out once, let go, where the entry point then stands', async () => {
  const { d, ids } = await stationDrawn();
  await act(async () => d.now.entryPoints.addAtMiddle());
  const heard = [d.now.entryPoints.spoken];
  const hear = () => {
    if (d.now.entryPoints.spoken !== heard.at(-1)) heard.push(d.now.entryPoints.spoken);
  };
  for (let i = 0; i < 12; i++) {
    await act(async () => d.now.entryPoints.step(ids()[0], 0, 1, i > 0));
    hear();
  }
  await act(async () => d.now.entryPoints.stopStepping());
  hear();
  // The focus going then says nothing more.
  await act(async () => d.now.entryPoints.stopStepping());
  hear();
  assert.deepEqual(heard, [
    'Both ways entry point, at the middle',
    'Both ways entry point, 12 m north of the middle',
  ]);
  await act(async () => d.now.entryPoints.remove(ids()[0]));
  assert.equal(d.now.entryPoints.spoken, '', 'nothing is left to say of one deleted');
  await d.unmount();
});

test('a move past 400 m of the box is refused, and is no edit; back toward it is taken', async () => {
  const far = { bound: 'Both', at: [121.05, 14.655] };
  const { d, ids } = await stationDrawn([far]);
  const move = (at) => act(async () => d.now.entryPoints.move(ids()[0], at));
  await move([121.05, 14.6551]);
  assert.deepEqual(d.now.entryPoints.refusal, { kind: 'move', metres: 534 });
  assert.equal(d.now.canUndo, false);
  assert.deepEqual(d.now.entryPoints.station.points[0].at, far.at);
  await move([121.05, 14.6549]);
  assert.equal(d.now.entryPoints.refusal, null, 'the refusal goes with the next edit');
  assert.equal(d.now.canUndo, true);
  await d.unmount();
});

test('a refusal ends with any change of the selection, an entry point or a corner, for good', async () => {
  const { d, ids } = await stationDrawn([{ bound: 'Both', at: [121.05, 14.65] }]);
  const ends = {
    'nothing selected, as by Escape': () => d.now.select(null),
    'a corner selected': () => d.now.select(1),
    'a corner added': () => void d.now.addPoint([121.0498, 14.65]),
    undo: () => d.now.undo(),
    redo: () => d.now.redo(),
    'a bound': () => d.now.entryPoints.setBound(ids()[0], 'Northbound'),
  };
  for (const [name, end] of Object.entries(ends)) {
    await act(async () => d.now.entryPoints.move(ids()[0], [121.05, 14.66]));
    assert.equal(d.now.entryPoints.refusal?.kind, 'move', name);
    await act(async () => end());
    assert.equal(d.now.entryPoints.refusal, null, name);
  }
  // Undo brings back the very list it was said of, and not the refusal.
  await act(async () => d.now.undo());
  await act(async () => d.now.entryPoints.select(ids()[0]));
  assert.equal(d.now.entryPoints.refusal, null);
  await d.unmount();
});

test('while a press holds the drawing, no entry point changes', async () => {
  const { d, ids } = await stationDrawn([{ bound: 'Both', at: [121.05, 14.65] }]);
  await act(async () => d.now.entryPoints.hold(true));
  await act(async () => d.now.entryPoints.remove(ids()[0]));
  assert.equal(ids().length, 1);
  await act(async () => d.now.entryPoints.hold(false));
  await act(async () => d.now.entryPoints.remove(ids()[0]));
  assert.equal(ids().length, 0);
  await d.unmount();
});

test('the focus follows an edit: to the new sign, or its row with the map covered; then the next row, or Add', async () => {
  const { d, ids } = await stationDrawn();
  await act(async () => d.now.entryPoints.addAtMiddle());
  assert.equal(page.focused, `entry-point-mark-${ids()[0]}`);
  page.shown = (id) => !id.startsWith('entry-point-mark-');
  await act(async () => d.now.entryPoints.addAtMiddle());
  const [first, second] = ids();
  assert.equal(page.focused, `entry-point-row-${second}`);
  await act(async () => d.now.entryPoints.remove(first));
  assert.equal(page.focused, `entry-point-row-${second}`);
  await act(async () => d.now.entryPoints.remove(second));
  assert.equal(page.focused, 'entry-point-add');
  page.shown = () => true;
  await d.unmount();
});

test('the focus is never left on the page: placing, its Cancel, an add undone, the last one gone', async () => {
  let onMap = 0;
  const canvas = {
    style: { setProperty: noop, removeProperty: noop },
    focus: () => (onMap += 1),
  };
  const map = quietMap();
  map.getCanvas = () => canvas;
  const { d, ids } = await stationDrawn([], map);
  await act(async () => d.now.entryPoints.startPlacing());
  // Cancel stands in Add's place, under the same id.
  assert.equal(page.focused, 'entry-point-add');
  page.focused = null;
  assert.equal(d.now.entryPoints.spoken, 'Tap the map to place it. Esc cancels.');
  await act(async () => d.now.entryPoints.stopPlacing());
  assert.equal(page.focused, 'entry-point-add');
  assert.equal(d.now.entryPoints.spoken, '');

  await act(async () => d.now.entryPoints.addAtMiddle());
  assert.equal(page.focused, `entry-point-mark-${ids()[0]}`);
  await act(async () => d.now.undo());
  assert.equal(page.focused, 'entry-point-add');
  assert.equal(onMap, 0);
  await act(async () => d.now.redo());
  // The form closed, as on a phone.
  page.shown = (id) => id.startsWith('entry-point-mark-');
  await act(async () => d.now.entryPoints.remove(ids()[0]));
  assert.equal(onMap, 1, 'the map has it');
  page.shown = () => true;
  await d.unmount();
});

test('a station opened again waits for no tap, and has nothing to say', async () => {
  const saved = [{ bound: 'Both', at: [121.05, 14.65] }];
  const { d } = await stationDrawn(saved);
  await act(async () => d.now.entryPoints.startPlacing());
  await act(async () =>
    d.now.loadArea('hintuan', 's1', d.now.controlPoints, {
      station: stationOf({ line: 'MRT-3', entryPoints: saved }),
    }),
  );
  assert.equal(d.now.entryPoints.isPlacing, false);
  assert.equal(d.now.entryPoints.spoken, '');
  await d.unmount();
});

test('a station takes 40 entry points, and no more', async () => {
  const { d, ids } = await stationDrawn(
    Array.from({ length: 39 }, (_, i) => ({ bound: 'Both', at: [121.05 + i * 1e-5, 14.65] })),
  );
  for (let i = 0; i < 2; i++) await act(async () => d.now.entryPoints.addAtMiddle());
  assert.equal(ids().length, 40);
  await d.unmount();
});

/** A sign on the map, less the map: its drag's hook, what it told, and pointer events to fire at it. */
async function signDrag() {
  const button = Object.assign(new EventTarget(), { focus: noop, setPointerCapture: noop });
  const told = [];
  const map = { project: () => ({ x: 0, y: 0 }), unproject: ([lng, lat]) => ({ lng, lat }) };
  const ref = { current: button };
  const drag = await mount(() =>
    useMarkDrag(map, ref, {
      at: [0, 0],
      onHold: (isHeld) => told.push(isHeld ? 'held' : 'let go'),
      onDrop: (at) => told.push(at),
    }),
  );
  const event = (type, props) => Object.assign(new Event(type, { cancelable: true }), props);
  const mouseAt = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientY: 0 };
  const fire = (type, clientX, over) =>
    act(async () => button.dispatchEvent(event(type, { ...mouseAt, clientX, ...over })));
  return { drag, told, fire, event };
}

test("a sign's drag ends where it is dropped; lost, it goes back and nothing drops it later", async () => {
  const { drag, told, fire, event } = await signDrag();
  const begin = async () => {
    told.length = 0;
    await fire('pointerdown', 0);
    await fire('pointermove', 20);
    assert.deepEqual([drag.now, told], [[20, 0], ['held']]);
  };
  await begin();
  await fire('pointerup', 30, { buttons: 0 });
  assert.deepEqual(told, ['held', 'let go', [30, 0]]);

  const lost = {
    'the window left': () => act(async () => windowEvents.dispatchEvent(new Event('blur'))),
    'let go outside, then moved back in': () => fire('pointermove', 40, { buttons: 0 }),
    'a second finger down': () =>
      act(async () => windowEvents.dispatchEvent(event('pointerdown', { pointerId: 2 }))),
  };
  for (const [name, lose] of Object.entries(lost)) {
    await begin();
    await lose();
    assert.equal(drag.now, null, name);
    // The mouse still down over it, or let go: no drag, no drop, and no hold taken again.
    await fire('pointermove', 50);
    await fire('pointerup', 50, { buttons: 0 });
    assert.deepEqual([drag.now, told], [null, ['held', 'let go']], name);
  }
  await drag.unmount();
});

test('a right-click on a sign goes no further, to the corner under it', async () => {
  const { drag, fire } = await signDrag();
  const heard = [];
  const stop = Event.prototype.stopPropagation;
  Event.prototype.stopPropagation = function () {
    heard.push(this.type);
    stop.call(this);
  };
  await fire('contextmenu', 0, { button: 2 });
  Event.prototype.stopPropagation = stop;
  assert.deepEqual(heard, ['contextmenu']);
  await drag.unmount();
});

test('one selection: a corner selected lets the entry point go, and the other way round', async () => {
  const { d, ids } = await stationDrawn([{ bound: 'Both', at: [121.05, 14.65] }]);
  await act(async () => d.now.entryPoints.select(ids()[0]));
  await act(async () => d.now.select(2));
  assert.deepEqual([d.now.selected, d.now.entryPoints.selectedId], [[2], null]);
  await act(async () => d.now.entryPoints.select(ids()[0]));
  assert.deepEqual([d.now.selected, d.now.entryPoints.selectedId], [[], ids()[0]]);
  await d.unmount();
});

test('a save says the entry points only once they differ, then always', async () => {
  const saved = [{ bound: 'Both', at: [121.05, 14.65] }];
  const { d, ids } = await stationDrawn(saved);
  assert.equal(d.now.entryPoints.toSave, undefined, 'untouched');
  await act(async () => d.now.entryPoints.onStored());
  assert.equal(d.now.entryPoints.toSave, undefined, 'a save of the name alone');
  await act(async () => d.now.entryPoints.remove(ids()[0]));
  assert.deepEqual(d.now.entryPoints.toSave, [], 'none left is said');
  await act(async () => d.now.undo());
  assert.equal(d.now.entryPoints.toSave, undefined, 'as it opened again');
  await act(async () => d.now.redo());
  // Undone while the save is on its way: it is what was sent that the draft says.
  const { onStored } = d.now.entryPoints;
  await act(async () => d.now.undo());
  assert.equal(d.now.entryPoints.toSave, undefined, 'none stored yet, or refused');
  await act(async () => onStored());
  assert.deepEqual(d.now.entryPoints.toSave, saved, 'the draft stored said none');
  await d.unmount();
});

test('a new outline has no entry points, nor does the drawing after a station', async () => {
  const { d } = await stationDrawn([{ bound: 'Both', at: [121.05, 14.65] }]);
  await act(async () => d.now.entryPoints.startPlacing());
  assert.equal(d.now.entryPoints.isPlacing, true);
  await act(async () => d.now.startArea('hintuan'));
  assert.equal(d.now.entryPoints.station, null);
  assert.equal(d.now.entryPoints.isPlacing, false);
  assert.equal(d.now.entryPoints.toSave, undefined);
  await d.unmount();
});
