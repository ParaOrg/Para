// The one place that remembers which recordings are withdrawn or gone: every read and check that
// says so is kept, whatever was read before it, and only a later yes takes that back.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/unavailable-recordings-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { contributionKeys } from '../../src/features/studio/data/contribution-keys.ts';
import { fetchListedFlags } from '../../src/features/studio/data/listed-flags-read.ts';
import { fetchListedHintos } from '../../src/features/studio/data/listed-hintos-read.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import {
  forgetRecording,
  hear,
  missingFrom,
  remember,
} from '../../src/features/studio/data/unavailable-recordings.ts';
import { isUploadAvailable } from '../../src/features/studio/data/upload-available.ts';
import { listNow } from '../../src/features/studio/data/use-contributions-query.ts';
import { createQueryClient } from '../../src/shared/lib/query-client.ts';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

const row = (id, over = {}) => ({
  id,
  receivedAt: 100,
  hiddenAt: null,
  isAvailable: true,
  line: [[121, 14.6]],
  box: [121, 14.6, 121, 14.6],
  ...over,
});
const list = (contributions, over = {}) => ({ contributions, since: 0, isCut: false, ...over });
const keptBy = (client) => client.getQueryData(contributionKeys.unavailable()) ?? {};
const howKept = (client) =>
  Object.fromEntries(Object.entries(keptBy(client)).map(([id, { how }]) => [id, how]));

test('a withdrawn recording keeps its row with no place on the map; a gone one leaves', () => {
  const held = list([row('a'), row('b'), row('c'), row('d', { hiddenAt: 1 })]);
  const kept = { b: { how: 'withdrawn', turn: 1 }, c: { how: 'gone', turn: 1 } };
  const now = (showHidden) =>
    listNow(held, kept, showHidden).contributions.map((c) => [
      c.id,
      c.isAvailable,
      !!c.line,
      !!c.box,
    ]);
  const shown = [
    ['a', true, true, true],
    ['b', false, false, false],
  ];
  assert.deepEqual(now(false), shown);
  assert.deepEqual(now(true), [...shown, ['d', true, true, true]]);
});

test('a yes takes a no back only from a read begun after it', () => {
  const kept = { a: { how: 'withdrawn', turn: 5 } };
  const yes = { available: ['a'] };
  assert.deepEqual(remember(kept, yes, { begun: 4, heard: 6 }), kept);
  assert.deepEqual(remember(kept, yes, { begun: 6, heard: 7 }), {});
  // Said again meanwhile, it is the later no that counts.
  const again = remember(kept, { available: [], refused: ['a'] }, { begun: 6, heard: 8 });
  assert.deepEqual(remember(again, yes, { begun: 7, heard: 9 }), again);
});

test('a refusal, which does not say deleted from withdrawn, brings no gone recording back', () => {
  const at = { begun: 2, heard: 3 };
  const gone = { a: { how: 'gone', turn: 1 } };
  assert.equal(remember(gone, { available: [], refused: ['a'] }, at).a.how, 'gone');
  assert.equal(remember(gone, { available: [], withdrawn: ['a'] }, at).a.how, 'withdrawn');
});

test('a list misses only what it would have held', () => {
  const known = [
    row('held'),
    row('left', { receivedAt: 60 }),
    row('hidden', { hiddenAt: 1 }),
    row('older', { receivedAt: 40 }),
  ];
  const read = list([row('held')], { since: 50 });
  assert.deepEqual(missingFrom(read, known, false), ['left']);
  assert.deepEqual(missingFrom(read, known, true), ['left', 'hidden']);
  // Cut at the newest, it says nothing of any older than its last.
  assert.deepEqual(missingFrom({ ...read, isCut: true }, known, false), []);
});

/** A database where `open` alone may still be drawn from. */
const oneAvailable = () =>
  setSupabase(
    fakeSupabase(({ table, filters }) => {
      if (table !== 'contribution') return { data: [] };
      const [, , asked] = filters.find(([op]) => op === 'eq' || op === 'in');
      return { data: [asked].flat().includes('open') ? [{ id: 'open', events: [] }] : [] };
    }).client,
  );

test('every read and check that is refused a recording is remembered', async () => {
  oneAvailable();
  for (const ask of [
    () => fetchListedHintos(['open', 'left']),
    () => fetchListedFlags(['open', 'left']),
    () => isUploadAvailable('left'),
  ]) {
    const client = createQueryClient();
    await hear(client, ask);
    assert.deepEqual(howKept(client), { left: 'withdrawn' });
    client.clear();
  }
});

test('a deleted recording stays gone, whatever a read begun before says', async () => {
  const client = createQueryClient();
  let answer;
  const reading = hear(client, () => new Promise((resolve) => (answer = resolve)));
  forgetRecording(client, 'a');
  answer({ value: null, available: ['a'] });
  await reading;
  assert.deepEqual(howKept(client), { a: 'gone' });
  client.clear();
});
