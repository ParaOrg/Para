// The studio's save flow (src/features/studio/panels/use-save-flow.ts): a save
// panel belongs to a drawing, so a drawing that ends with the panel open
// closes it, and the next drawing starts without one.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/save-flow-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { notifyPlaceChecked } from '../../src/features/studio/data/review-events.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { useBoxesLeft } from '../../src/features/studio/panels/use-boxes-left.ts';
import { useSaveFlow } from '../../src/features/studio/panels/use-save-flow.ts';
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

test('a drawing that ends with its save panel open closes the panel; the next one starts without it', async () => {
  const seen = {};
  function Probe({ isDrawing }) {
    const flow = useSaveFlow({
      isDrawing,
      recoveryError: null,
      cancelDrawing: noop,
      reloadRoutes: noop,
      reloadHotspots: noop,
    });
    seen.isSaving = flow.isSaving;
    seen.setIsSaving = flow.setIsSaving;
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe, { isDrawing: true })));
  await act(async () => seen.setIsSaving(true));
  assert.equal(seen.isSaving, true, 'Done opens the panel');
  // The toolbar's Cancel, reached behind the panel: the drawing ends.
  await act(async () => root.render(h(Probe, { isDrawing: false })));
  assert.equal(seen.isSaving, false, 'the panel closes with the drawing');
  await act(async () => root.render(h(Probe, { isDrawing: true })));
  assert.equal(seen.isSaving, false, 'a new drawing does not open on the save form');
  await act(async () => root.unmount());
});

test('the boxes publishes left are kept until each is looked at again; Try again redoes them and says so', async () => {
  let boxes;
  let retried = 0;
  function Probe() {
    boxes = useBoxesLeft(() => (retried += 1));
    return null;
  }
  const { client: supabase, log } = fakeSupabase(() => ({ data: [] }));
  setSupabase(supabase);
  const root = createRoot({ ...container });
  const client = new QueryClient();
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));
  const box = (id, why) => ({ id, name: id, why, again: { check: [id], place: [id, 'other'] } });
  const tell = (checked, left) =>
    act(async () => notifyPlaceChecked({ checked, left, isRetry: false }));
  const said = () => [boxes.left.map((b) => b.id), boxes.saying, boxes.isUpdated];

  await tell(['A', 'B'], [box('A', 'failed'), box('B', 'draft')]);
  assert.deepEqual(said(), [['A', 'B'], 1, false]);
  // A publish at another place takes nothing back and says nothing again.
  await tell(['C'], []);
  assert.deepEqual(said(), [['A', 'B'], 1, false]);
  await tell(['B'], []);
  assert.deepEqual(said(), [['A'], 1, false]);
  // Nothing is on the map now, so there is nothing left to write.
  // Pressed twice, it is done once.
  await act(async () => {
    boxes.onRetry();
    boxes.onRetry();
  });
  await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.deepEqual(said(), [[], 2, true]);
  assert.equal(retried, 1);
  assert.equal(log.filter((q) => q.table === 'stop').length, 1);
  await tell(['A'], [box('A', 'failed')]);
  await act(async () => boxes.onRetry());
  await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.equal(retried, 2, 'and can be pressed again after');
  await act(async () => root.unmount());
  client.clear();
});
