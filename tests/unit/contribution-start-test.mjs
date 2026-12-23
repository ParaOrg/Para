// Use this line and Draw a hintuan here, apart from the browser: the upload's
// line thinned to what the router is asked for, the box a hinto starts, and a ride whose contributor
// withdrew their consent: no drawing begins from it, and one begun before is not saved.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribution-start-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';

import {
  boxAround,
  controlPointsOf,
} from '../../src/features/studio/contributors/actions/contribution-start.ts';
import { useAvailableStart } from '../../src/features/studio/contributors/actions/use-available-start.ts';
import { useContributionStart } from '../../src/features/studio/contributors/actions/use-contribution-start.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { SaveCheckContext } from '../../src/features/studio/panels/save-check.ts';
import { useHotspotSave } from '../../src/features/studio/panels/use-hotspot-save.ts';
import { useRouteSave } from '../../src/features/studio/panels/use-route-save.ts';
import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import { createQueryClient } from '../../src/shared/lib/query-client.ts';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

// ------------------------------------------------------------ React in Node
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
const doc = {
  nodeType: 9,
  addEventListener: noop,
  removeEventListener: noop,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
globalThis.document ??= doc;
const { createRoot } = await import('react-dom/client');

/** A wandering line north, a point every ~10 m, 600 of them. */
const wander = Array.from({ length: 600 }, (_, i) => [
  121.05 + Math.sin(i / 20) * 0.0004,
  14.7 + i * 0.00009,
]);

test('a long line becomes few control points, ends kept, in order', () => {
  const points = controlPointsOf(wander);
  assert.ok(points.length >= 2 && points.length <= 25, `${points.length} points`);
  assert.deepEqual(points[0], wander[0]);
  assert.deepEqual(points.at(-1), wander.at(-1));
  for (let i = 1; i < points.length; i += 1) assert.ok(points[i][1] > points[i - 1][1]);
});

test('a straight line needs only its two ends', () => {
  const straight = Array.from({ length: 50 }, (_, i) => [121.05, 14.7 + i * 0.0001]);
  assert.equal(controlPointsOf(straight).length, 2);
});

test('the box a hinto starts surrounds it, four corners, about 40 m across', () => {
  const at = [121.06, 14.68];
  const box = boxAround(at);
  assert.equal(box.length, 4);
  assert.ok(pointInRing(at, box));
  assert.ok(!pointInRing([121.06, 14.6806], box), 'a point 60 m north is outside');
  assert.ok(pointInRing([121.06, 14.6801], box), 'a point 11 m north is inside');
});

const RIDE = 'c0000000-0000-4000-8000-000000000001';
const LINE = [
  [121.05, 14.7],
  [121.05, 14.71],
];
const fromRide = {
  kind: 'direction',
  contributionId: RIDE,
  points: LINE,
  startName: '',
  endName: '',
};
const fromHinto = { kind: 'hintuan', contributionId: RIDE, ring: boxAround(LINE[0]) };
const WITHDRAWN_AT = '2026-12-23T08:00:00+00:00';

/** A database with the one ride: `ride.withdrawnAt` is its mark, changed as a test goes. */
function rideDatabase() {
  const ride = { withdrawnAt: null, isDeleted: false, error: null };
  const fake = fakeSupabase(({ table, op, filters }) => {
    if (table !== 'contribution' || op !== 'select') return { data: [] };
    if (ride.error) return { error: ride.error };
    const wantsUnmarked = filters.some(([f, col]) => f === 'is' && col === 'consent_withdrawn_at');
    const isFound = !ride.isDeleted && (!wantsUnmarked || ride.withdrawnAt === null);
    return { data: isFound ? [{ id: RIDE }] : [] };
  });
  setSupabase(fake.client);
  return { ride, log: fake.log };
}

async function mount(Probe) {
  const client = createQueryClient();
  const root = createRoot({ ...container });
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));
  return async () => {
    await act(async () => root.unmount());
    client.clear();
  };
}
/** Presses, and lets the request it made come back. */
const pressed = (press) =>
  act(async () => {
    press();
    await new Promise((done) => setImmediate(done));
  });

test('a ride read before it was withdrawn or deleted begins no drawing, and the editor is told', async () => {
  const { ride } = rideDatabase();
  const begun = [];
  const refused = [];
  let start;
  const unmount = await mount(function Probe() {
    start = useAvailableStart({
      onStart: (next) => begun.push(next.kind),
      onRefused: (text) => refused.push(text),
    });
    return null;
  });
  const pressBoth = async () => {
    begun.length = refused.length = 0;
    await pressed(() => start(fromRide));
    await pressed(() => start(fromHinto));
  };
  await pressBoth();
  assert.deepEqual([begun, refused], [['direction', 'hintuan'], []]);
  const GONE = 'This upload is no longer available, so nothing new can be drawn from it.';
  ride.withdrawnAt = WITHDRAWN_AT;
  await pressBoth();
  assert.deepEqual([begun, refused], [[], [GONE, GONE]]);
  Object.assign(ride, { withdrawnAt: null, isDeleted: true });
  await pressBoth();
  assert.deepEqual([begun, refused], [[], [GONE, GONE]]);
  // An answer that never came is not a yes.
  ride.error = { message: 'no signal' };
  await pressBoth();
  const UNKNOWN = 'The upload could not be checked: no signal';
  assert.deepEqual([begun, refused], [[], [UNKNOWN, UNKNOWN]]);
  await unmount();
});

test('a drawing whose ride is withdrawn meanwhile is not saved, even once said not to be from it', async () => {
  const { ride, log } = rideDatabase();
  const seen = {};
  function Saves() {
    seen.route = useRouteSave({
      facts: {
        borrowedForSave: async () => 0,
        borrowParent: null,
        borrowPart: null,
        reversed: false,
      },
      draw: { controlPoints: LINE, segments: [] },
      hotspots: [],
    });
    seen.hotspot = useHotspotSave({});
    return null;
  }
  const unmount = await mount(function Shell() {
    const [drawing, setDrawing] = useState(false);
    seen.source = useContributionStart({
      map: null,
      draw: {
        drawing,
        controlPoints: LINE,
        startWithPoints: () => setDrawing(true),
        loadArea: () => setDrawing(true),
        cancel: noop,
      },
      setNotice: noop,
    });
    return h(SaveCheckContext, { value: seen.source.checkSource }, h(Saves));
  });
  await act(async () => seen.source.begin(fromRide));
  await act(async () => seen.source.forget());
  const save = {
    route: () => seen.route.save({ routeId: null, directionId: null }, 'draft'),
    hotspot: () =>
      seen.hotspot.save({ hotspotId: null, ring: fromHinto.ring, hotspots: [] }, {}, 'draft'),
  };
  const NOT_SAVED =
    'The upload this drawing began from is no longer available, so it can’t be saved.';
  for (const kind of ['route', 'hotspot']) {
    ride.withdrawnAt = null;
    await act(save[kind]);
    assert.notEqual(
      seen[kind].error,
      NOT_SAVED,
      `${kind}: a ride not withdrawn holds no save back`,
    );
    ride.withdrawnAt = WITHDRAWN_AT;
    log.length = 0;
    await act(save[kind]);
    assert.equal(seen[kind].error, NOT_SAVED, kind);
    // Its ride asked about, and nothing written.
    assert.deepEqual(
      log.map((q) => q.table),
      ['contribution'],
      kind,
    );
  }
  await unmount();
});
