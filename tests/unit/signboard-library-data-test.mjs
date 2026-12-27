// What the studio asks the database for the signboard library
// (src/features/studio/data/signboard-library-read.ts, signboard-library-write.ts),
// against a fake client: the rows as the studio has them, a database without
// the tables yet, and the order and the words of a save.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakeSupabase } from './fixtures/fake-supabase.mjs';
import { signboardFingerprint } from '../../src/features/studio/data/signboard-fingerprint.ts';
import { fetchSignboardLibrary } from '../../src/features/studio/data/signboard-library-read.ts';
import {
  saveSignboard,
  setSignboardTakenOut,
} from '../../src/features/studio/data/signboard-library-write.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';

const row = (id, name, over = {}) => ({
  id,
  name,
  file_name: `${id}.svg`,
  other_file_names: [],
  fingerprint: id,
  taken_out_at: null,
  ...over,
});
const answering = (byTable) => {
  const fake = fakeSupabase((q) => byTable[q.table === 'rpc' ? q.op : q.table]);
  setSupabase(fake.client);
  return fake;
};

test('the library is read by name, each signboard with its files and hotspots', async () => {
  answering({
    signboard: {
      data: [
        row('b', 'Tala', { other_file_names: ['old.svg'], taken_out_at: '2026-12-24T00:00:00Z' }),
        row('a', 'Bayan'),
      ],
      count: 2,
    },
    signboard_stop: {
      data: [
        { signboard_id: 'b', stop_id: 'h1' },
        { signboard_id: 'b', stop_id: 'h2' },
      ],
      count: 2,
    },
  });
  const library = await fetchSignboardLibrary();
  assert.equal(library.isInPlace, true);
  assert.deepEqual(
    library.signboards.map((s) => [s.name, s.fileNames, s.hotspotIds, s.isTakenOut]),
    [
      ['Bayan', ['a.svg'], [], false],
      ['Tala', ['b.svg', 'old.svg'], ['h1', 'h2'], true],
    ],
  );
});

test('a database without its tables has no library; any other refusal is an error', async () => {
  const refused = (code) => ({ error: { code, message: 'no' } });
  const both = (answer) => ({ signboard: answer, signboard_stop: answer });
  for (const code of ['PGRST205', '42P01']) {
    answering(both(refused(code)));
    assert.deepEqual(await fetchSignboardLibrary(), { isInPlace: false });
  }
  answering(both(refused('42501')));
  await assert.rejects(fetchSignboardLibrary());
});

const NOTHING = { name: '', hotspotIds: [] };
const PICTURE = { fileName: 'new.svg', svg: '<svg/>', fingerprint: 'f' };

test("a new signboard's file goes first, then its name and hotspots together", async () => {
  const { log, storage } = answering({ save_signboard: { data: 'id' } });
  const saved = {
    id: null,
    picture: PICTURE,
    name: 'Tala',
    hotspotIds: ['h1'],
    mayStandAs: [NOTHING],
  };
  assert.equal(await saveSignboard(saved), 'id');
  assert.equal(storage.calls[0].path, 'new.svg');
  assert.deepEqual(log[0].payload, {
    p_name: 'Tala',
    p_added: ['h1'],
    p_removed: [],
    p_file_name: 'new.svg',
    p_fingerprint: 'f',
  });
  // The file already there is this drawing, from a save whose second step failed.
  storage.uploaded = () => ({ error: { message: 'exists', statusCode: '409' } });
  assert.equal(await saveSignboard(saved), 'id');
  storage.uploaded = () => ({ error: { message: 'bucket full', statusCode: '500' } });
  await assert.rejects(saveSignboard(saved), /not uploaded: bucket full/);
  assert.equal(log.length, 2);
});

test("a change sends no file, and a refusal is in the editor's words", async () => {
  const { log, storage } = answering({
    save_signboard: { error: { code: '42501', message: 'permission denied for table signboard' } },
    signboard: { data: [] },
  });
  await assert.rejects(
    saveSignboard({ id: 'a', picture: null, name: 'Tala', hotspotIds: [], mayStandAs: [NOTHING] }),
    /^Error: This account may not change the signboards\.$/,
  );
  assert.deepEqual(log[0].payload, { p_name: 'Tala', p_added: [], p_removed: [], p_id: 'a' });
  assert.equal(storage.calls.length, 0);
  // Row security answers a change it refuses with no row.
  await assert.rejects(setSignboardTakenOut('a', true), /no longer in the library/);
});

test('only what the editor changed is sent, so what another editor changed stays', async () => {
  const { log } = answering({ save_signboard: { data: 'a' } });
  const opened = { name: 'Tala', hotspotIds: ['h1', 'h2'] };
  const signboard = { id: 'a', picture: null, name: 'Tala', mayStandAs: [opened] };
  await saveSignboard({ ...signboard, hotspotIds: ['h2', 'h3'] });
  assert.deepEqual(log[0].payload, { p_added: ['h3'], p_removed: ['h1'], p_id: 'a' });
});

test('after a save that may have gone through, what is put back is sent, and nothing untouched', async () => {
  const { log } = answering({ save_signboard: { data: 'a' } });
  const opened = { name: 'Centris', hotspotIds: ['h1', 'h2'] };
  const sent = { name: 'Wrong', hotspotIds: ['h2', 'h3'] };
  const again = { id: 'a', picture: null, mayStandAs: [opened, sent] };
  await saveSignboard({ ...again, ...opened });
  const putBack = { p_name: 'Centris', p_added: ['h1'], p_removed: ['h3'], p_id: 'a' };
  assert.deepEqual(log[0].payload, putBack, 'h2 was never changed');
  await saveSignboard({ ...again, ...sent });
  const asBefore = { p_name: 'Wrong', p_added: ['h3'], p_removed: ['h1'], p_id: 'a' };
  assert.deepEqual(log[1].payload, asBefore, 'tried again as it was');
  await saveSignboard({ ...again, name: 'Centris', mayStandAs: [opened, opened], hotspotIds: [] });
  assert.equal('p_name' in log[2].payload, false, 'a name never changed is never sent');
});

test('the same drawing has the same fingerprint, as the database keeps it', async () => {
  assert.equal(
    await signboardFingerprint('<svg/>'),
    await signboardFingerprint(['<svg', '/>'].join('')),
  );
  assert.match(await signboardFingerprint('<svg/>'), /^[0-9a-f]{64}$/);
  assert.notEqual(await signboardFingerprint('<svg/>'), await signboardFingerprint('<svg />'));
});
