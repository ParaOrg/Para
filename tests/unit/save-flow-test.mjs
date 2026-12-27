// The studio's save flow (src/features/studio/panels/use-save-flow.ts): a save
// panel belongs to a drawing, so a drawing that ends with the panel open
// closes it, and the next drawing starts without one.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/save-flow-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { runReviewCommand } from '../../src/features/studio/data/review-commands.ts';
import { notifyPlaceChecked } from '../../src/features/studio/data/review-events.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { discardedToast } from '../../src/features/studio/panels/discarded-toast.ts';
import { useBoxBound } from '../../src/features/studio/panels/use-box-bound.ts';
import { useBoxesLeft } from '../../src/features/studio/panels/use-boxes-left.ts';
import { useHotspotSave } from '../../src/features/studio/panels/use-hotspot-save.ts';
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

test('what was done is said as a success; a refused reset link, or a discard not all done, as a problem', async () => {
  let flow;
  function Probe() {
    flow = useSaveFlow({
      ...{ isDrawing: true, recoveryError: 'expired', cancelDrawing: noop },
      ...{ reloadRoutes: noop, reloadHotspots: noop },
    });
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  assert.deepEqual(flow.toast, { kind: 'problem', text: 'Reset link problem: expired' });
  for (const done of ['onDrafted', 'onPublished', 'onUnpublished']) {
    await act(async () => flow[done]());
    assert.equal(flow.toast.kind, 'success', done);
  }
  await act(async () => flow.onDiscarded(discardedToast({ code: 'discarded' })));
  assert.deepEqual(flow.toast, {
    kind: 'success',
    text: 'Draft discarded. What is published is unchanged.',
  });
  assert.equal(discardedToast({ code: 'discarded', usesLeft: 'no signal' }).kind, 'problem');
  await act(async () => root.unmount());
});

test('a publish with no answer has the map’s routes and hotspots read again; a refused one has not', async () => {
  const read = [];
  const options = {
    ...{ isDrawing: true, recoveryError: null, cancelDrawing: () => read.push('cancelled') },
    ...{ reloadRoutes: () => read.push('routes'), reloadHotspots: () => read.push('hotspots') },
  };
  function Probe() {
    useSaveFlow(options);
    return null;
  }
  let answer = { data: { code: 'busy' } };
  const { client } = fakeSupabase((q) => (q.table === 'rpc' ? answer : { data: [], count: 0 }));
  setSupabase(client);
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  for (const kind of ['route', 'hotspot']) {
    const draft = { id: 'd', kind, revision: 1, subject_id: 's', payload: {}, created_at: '' };
    const publish = () => runReviewCommand({ action: 'publish', draft }, noop);
    answer = { data: { code: 'busy' } };
    await publish();
    assert.deepEqual(read, [], kind);
    answer = { error: { message: 'no signal' } };
    await assert.rejects(publish(), /no signal/);
    assert.deepEqual(read.splice(0), ['routes', 'hotspots'], kind);
  }
  await act(async () => root.unmount());
  setSupabase(null);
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

test('a hotspot save says it is stored only once it may be; a refusal waits for the map read again', async () => {
  let form;
  const heard = [];
  let readAgain;
  const onConflict = () =>
    new Promise((resolve) => {
      heard.push('reading');
      readAgain = resolve;
    });
  function Probe() {
    form = useHotspotSave({ onConflict, onDrafted: () => heard.push('drafted') });
    return null;
  }
  const north = {
    position: 1,
    bound: 'Northbound',
    point: { type: 'Point', coordinates: [121, 14] },
  };
  let published = [north];
  let answer = () => ({ data: { code: 'ok' } });
  const { client: supabase } = fakeSupabase((q) => {
    if (q.table === 'stop')
      return { data: { revision: 9, line: 'MRT-3', bound: null, stop_entry_point: published } };
    return q.table === 'rpc' ? answer() : { data: null };
  });
  setSupabase(supabase);
  const client = new QueryClient();
  const root = createRoot({ ...container });
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));

  const ring = [
    [121, 14],
    [121.001, 14],
    [121.001, 14.001],
  ];
  const names = { name: 'Boni', informal: '' };
  const input = { kind: 'hintuan', ...names, aliases: [], note: '', ring, directions: [] };
  const points = { entryPoints: [{ bound: 'Both', at: [121, 14.0005] }], openedEntryPoints: [] };
  const save = () =>
    form.save(
      { ring, hotspots: [], hotspotId: 'h', ...names },
      { ...input, ...points },
      'draft',
      () => heard.push('stored'),
    );

  await act(async () => void save());
  assert.deepEqual([heard, form.busy, form.error], [['reading'], 'draft', null]);
  await act(async () => readAgain());
  assert.match(form.error.text, /^This changed on the map since you opened it\./);
  assert.deepEqual([heard, form.busy], [['reading'], null], 'refused, so not stored');

  published = [];
  await act(async () => save());
  assert.deepEqual([heard.splice(0), form.error], [['reading', 'stored', 'drafted'], null]);
  // The answer lost on its way back: the draft may be there.
  answer = () => ({ error: { message: 'Failed to fetch' } });
  await act(async () => save());
  assert.deepEqual(heard, ['stored']);
  assert.match(form.error.text, /^Para did not answer, so your draft may not be saved/);
  await act(async () => root.unmount());
  client.clear();
  setSupabase(null);
});

test('a bound chosen, refused and put back is not said; one stored is', async () => {
  let box;
  function Probe() {
    box = useBoxBound('hintuan', null, null);
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  await act(async () => box.choice.onChange('Northbound'));
  const { onStored } = box;
  await act(async () => box.choice.onChange(null));
  assert.equal(box.toSave, undefined, 'as it opened');
  await act(async () => onStored());
  assert.equal(box.toSave, null, 'the draft says Northbound: none is said');
  await act(async () => root.unmount());
});
