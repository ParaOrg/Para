// The drawing's draft (src/features/studio/drawing/draft.ts): what a reload
// restores from it, and the stored shape the suites and check-build read.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/draft-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDraft, restoredState } from '../../src/features/studio/drawing/draft.ts';
import { changedAgo, readDraftAbout } from '../../src/features/studio/drawing/draft-about.ts';
import { entryPointsToSave } from '../../src/features/studio/drawing/station-entry-points.ts';
import { toStored } from '../../src/features/studio/drawing/stored-draft.ts';

const KEY = 'para.draft.v1';

/** A point at [lng, 14.7]: one object per call, so identity can be checked. */
const pt = (lng) => [lng, 14.7];
/** A routed segment between two points, with the roads it follows. */
const routed = (a, b) => ({ snap: 'snapped', coordinates: [a, b], streets: [] });
/** A stand-in still waiting for the router when the draft was written. */
const pending = (a, b) => ({ snap: 'snapped', coordinates: [a, b], pending: true });

/** The stored draft under a fake localStorage for the test, as a page would read it. */
const stored = (raw) => {
  const store = new Map(raw === null ? [] : [[KEY, raw]]);
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
};

test('restoredState strips pending to a plain segment and asks for its run again', () => {
  const points = [pt(121), pt(121.01), pt(121.02), pt(121.03)];
  const segments = [
    routed(points[0], points[1]),
    pending(points[1], points[2]),
    pending(points[2], points[3]),
  ];
  const r = restoredState({
    controlPoints: points,
    segments,
    target: { routeId: 'r1', directionId: 'd1' },
  });
  assert.equal(r.controlPoints, points);
  assert.equal(r.segments[0], segments[0]);
  assert.deepEqual(r.segments[1], { snap: 'snapped', coordinates: [points[1], points[2]] });
  assert.equal('pending' in r.segments[2], false);
  assert.deepEqual(r.pendingRuns, [[1, 2]]);
  assert.deepEqual(r.target, { routeId: 'r1', directionId: 'd1' });
  assert.equal(r.area, null);
  assert.equal(r.borrow, null);
  assert.equal(r.join, null);
});

test('restoredState resolves the join index to the very point, and keeps the borrow', () => {
  const points = [pt(121), pt(121.01), pt(121.02)];
  const r = restoredState({
    controlPoints: points,
    segments: [routed(points[0], points[1]), routed(points[1], points[2])],
    target: { routeId: null, directionId: null },
    borrow: { directionId: 'd9', part: 'end' },
    join: 1,
  });
  assert.equal(r.join, points[1]);
  assert.deepEqual(r.borrow, { directionId: 'd9', part: 'end' });
  assert.equal(
    restoredState({ controlPoints: points, segments: [], target: r.target, join: 7 }).join,
    null,
  );
});

test('restoredState asks for nothing for an area, however its edges were stored', () => {
  const ring = [pt(121), pt(121.01), pt(121.02)];
  const r = restoredState({
    controlPoints: ring,
    segments: [pending(ring[0], ring[1]), pending(ring[1], ring[2])],
    target: { routeId: null, directionId: null },
    area: { kind: 'terminal', hotspotId: 'h1' },
  });
  assert.deepEqual(r.area, { kind: 'terminal', hotspotId: 'h1' });
  assert.deepEqual(r.pendingRuns, []);
  assert.equal('pending' in r.segments[0], false);
});

test('readDraft reads the stored words (variantId, stopId) as directionId and hotspotId', () => {
  stored(
    JSON.stringify({
      controlPoints: [pt(121), pt(121.01)],
      segments: [routed(pt(121), pt(121.01))],
      target: { routeId: 'r1', variantId: 'd1' },
      area: { kind: 'hintuan', stopId: 'h2' },
      borrow: { variantId: 'd3', part: 'start' },
      join: 0,
    }),
  );
  const d = readDraft();
  assert.deepEqual(d.target, { routeId: 'r1', directionId: 'd1' });
  assert.deepEqual(d.area, { kind: 'hintuan', hotspotId: 'h2' });
  assert.deepEqual(d.borrow, { directionId: 'd3', part: 'start' });
  assert.equal(d.join, 0);
  assert.equal(d.controlPoints.length, 2);
  assert.equal('variantId' in d.target, false);
});

test('readDraft is null with nothing stored, something unreadable, or a draft with no points', () => {
  stored(null);
  assert.equal(readDraft(), null);
  stored('{not json');
  assert.equal(readDraft(), null);
  stored(
    JSON.stringify({ controlPoints: [], segments: [], target: { routeId: null, variantId: null } }),
  );
  assert.equal(readDraft(), null);
  stored(JSON.stringify({ target: { routeId: null, variantId: null } }));
  assert.equal(readDraft(), null);
});

test('readDraft is null for a draft not of the stored shape, which the restore could not read', () => {
  const points = [pt(121), pt(121.01)];
  const target = { routeId: null, variantId: null };
  stored(JSON.stringify({ controlPoints: points, segments: { 0: 'not a list' }, target }));
  assert.equal(readDraft(), null, 'segments not a list');
  stored(JSON.stringify({ controlPoints: [[121, 'north']], segments: [], target }));
  assert.equal(readDraft(), null, 'a point that is not [lng, lat]');
  stored(JSON.stringify({ controlPoints: points, segments: [{ snap: 'snapped' }], target }));
  assert.equal(readDraft(), null, 'a segment with no coordinates');
  stored(JSON.stringify({ controlPoints: points, segments: [], target: 'r1' }));
  assert.equal(readDraft(), null, 'a target that is not one');
});

test('readDraft still reads a draft with no segments, as an older build left them', () => {
  stored(JSON.stringify({ controlPoints: [pt(121)], target: { routeId: null, variantId: null } }));
  const d = readDraft();
  assert.deepEqual(d.segments, []);
  assert.deepEqual(restoredState(d).segments, []);
});

test('a draft keeps the upload it began from, and an older one with none still reads', () => {
  const draft = { controlPoints: [pt(121)], target: { routeId: null, variantId: null } };
  const upload = { id: 'u1', isDenied: true };
  for (const [kept, restored] of [
    [{ upload }, upload],
    [{ upload: null }, null],
    [{}, null],
  ]) {
    stored(JSON.stringify({ ...draft, ...kept }));
    assert.deepEqual(restoredState(readDraft()).upload, restored);
  }
});

test("a draft keeps a station's entry points and those it opened with; an older one says none", () => {
  const draft = { controlPoints: [pt(121)], target: { routeId: null, variantId: null } };
  const north = { bound: 'Northbound', at: [121, 14.7] };
  const both = { bound: 'Both', at: [121.001, 14.7] };
  stored(
    JSON.stringify({
      ...draft,
      entryPoints: { line: 'MRT-3', points: [north], opened: [], isSaid: false },
    }),
  );
  const { station } = restoredState(readDraft());
  const [{ id, ...point }] = station.points;
  assert.deepEqual([typeof id, point], ['string', north]);
  assert.deepEqual([station.line, station.opened], ['MRT-3', []]);
  assert.deepEqual(entryPointsToSave(station), [north], 'changed before the reload, said after it');

  const untouched = { line: 'MRT-3', points: [both], opened: [both], isSaid: false };
  stored(JSON.stringify({ ...draft, entryPoints: untouched }));
  assert.equal(entryPointsToSave(restoredState(readDraft()).station), undefined);
  // The draft of an older build: nothing known of them, so nothing said.
  stored(JSON.stringify(draft));
  assert.equal(restoredState(readDraft()).station, null);
});

test('what is stored of a station has no id of the drawing’s own', () => {
  const at = [121, 14.7];
  const station = {
    line: 'PRFS',
    points: [{ id: 'x', bound: 'Both', at }],
    opened: [],
    isSaid: true,
  };
  const kept = { controlPoints: [at], segments: [], target: { routeId: null, directionId: null } };
  const { entryPoints } = toStored({ ...kept, station });
  assert.deepEqual(entryPoints, {
    line: 'PRFS',
    points: [{ bound: 'Both', at }],
    opened: [],
    isSaid: true,
  });
});

test('what is kept beside a drawing: when it was last changed, and nothing for an older one', () => {
  stored(null);
  assert.equal(readDraftAbout(), null);
  globalThis.localStorage.setItem('para.draft.about.v1', '{"savedAt":5,"tool":"move"}');
  assert.deepEqual(readDraftAbout(), { savedAt: 5, tool: 'move' });
  globalThis.localStorage.setItem('para.draft.about.v1', '{"savedAt":"soon"}');
  assert.equal(readDraftAbout(), null);
  const minutes = (n) => changedAgo(0, n * 60_000);
  assert.deepEqual([0, 1, 5, 60, 180, 60 * 24, 60 * 72].map(minutes), [
    'just now',
    'a minute ago',
    '5 minutes ago',
    'an hour ago',
    '3 hours ago',
    'a day ago',
    '3 days ago',
  ]);
});
