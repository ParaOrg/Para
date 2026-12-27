// The one place that remembers which recordings are withdrawn or gone: every read and check that
// says so is kept, whatever was read before it, and only a later yes takes that back.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/unavailable-recordings-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { ANSWER_LIMIT_MS } from '../../src/features/studio/data/answer-limit.ts';
import { contributionKeys } from '../../src/features/studio/data/contribution-keys.ts';
import { fetchContributions } from '../../src/features/studio/data/contributions-read.ts';
import { narrowedTo, standInFor } from '../../src/features/studio/data/held-list.ts';
import { fetchListedFlags } from '../../src/features/studio/data/listed-flags-read.ts';
import { fetchListedHintos } from '../../src/features/studio/data/listed-hintos-read.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import {
  forgetRecording,
  hear,
  missingFrom,
  NOTHING_REMEMBERED,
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
const keptBy = (client) => client.getQueryData(contributionKeys.unavailable())?.noes ?? {};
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

test('a refused recording leaves the map too, and is not said to be withdrawn', () => {
  const now = (how) =>
    listNow(list([row('a', { isWithdrawn: false })]), { a: { how, turn: 1 } }, false)
      .contributions[0];
  const { isAvailable, isWithdrawn, line, box } = now('refused');
  assert.deepEqual([isAvailable, isWithdrawn, line, box], [false, false, null, null]);
  assert.equal(now('withdrawn').isWithdrawn, true);
});

test('a yes takes a no back only from a read begun after it', () => {
  const kept = { noes: { a: { how: 'withdrawn', turn: 5 } }, yeses: {} };
  const yes = { available: ['a'] };
  assert.deepEqual(remember(kept, yes, { begun: 4, heard: 6 }), kept);
  assert.deepEqual(remember(kept, yes, { begun: 6, heard: 7 }).noes, {});
  // Said again meanwhile, it is the later no that counts.
  const again = remember(kept, { refused: ['a'] }, { begun: 6, heard: 8 });
  assert.deepEqual(remember(again, yes, { begun: 7, heard: 9 }), again);
});

test('a refusal, which does not say deleted from withdrawn, brings no gone recording back', () => {
  const at = { begun: 2, heard: 3 };
  const gone = { noes: { a: { how: 'gone', turn: 1 } }, yeses: {} };
  assert.equal(remember(gone, { refused: ['a'] }, at).noes.a.how, 'gone');
  assert.equal(remember(NOTHING_REMEMBERED, { refused: ['a'] }, at).noes.a.how, 'refused');
  assert.equal(remember(gone, { withdrawn: ['a'] }, at).noes.a.how, 'withdrawn');
});

test('a list begun before the last yes drops nothing it left out, but its other noes count', () => {
  const told = (said, at) =>
    remember(remember(NOTHING_REMEMBERED, { available: ['a'] }, { begun: 2, heard: 3 }), said, at)
      .noes.a?.how;
  const old = { begun: 1, heard: 4 };
  assert.equal(told({ missing: ['a'] }, old), undefined);
  assert.equal(told({ withdrawn: ['a'] }, old), 'withdrawn');
  assert.equal(told({ refused: ['a'] }, old), 'refused');
  assert.equal(told({ missing: ['a'] }, { begun: 4, heard: 5 }), 'gone');
  // A yes that did not count, as a withdrawal was heard since, is no yes.
  const withdrawn = { noes: { a: { how: 'withdrawn', turn: 5 } }, yeses: {} };
  const late = remember(withdrawn, { available: ['a'] }, { begun: 4, heard: 7 });
  assert.equal(remember(late, { missing: ['a'] }, { begun: 6, heard: 8 }).noes.a.how, 'gone');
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
    (tell) => fetchListedHintos(['open', 'left'], tell),
    (tell) => fetchListedFlags(['open', 'left'], tell),
    (tell) => isUploadAvailable('left', tell),
  ]) {
    const client = createQueryClient();
    await hear(client, ask);
    assert.deepEqual(howKept(client), { left: 'refused' });
    client.clear();
  }
});

const FLAG = { kind: 'mark', at: '2026-12-23T08:00:00+00:00' };
const FAILED = { error: { message: 'no signal' } };
const settled = () => new Promise(setImmediate);
/** A promise answered from outside. */
const later = () => {
  let answer;
  const promise = new Promise((resolve) => (answer = resolve));
  return { promise, answer };
};

test('a read that fails keeps the no it had already heard', async () => {
  // Which may be drawn from is answered, then what they hold is not.
  setSupabase(
    fakeSupabase(({ table }) =>
      table === 'contribution' ? { data: [{ id: 'open', events: [FLAG] }] } : FAILED,
    ).client,
  );
  for (const read of [fetchListedHintos, fetchListedFlags]) {
    const client = createQueryClient();
    await assert.rejects(hear(client, (tell) => read(['open', 'left'], tell)));
    assert.deepEqual(howKept(client), { left: 'refused' }, read.name);
    client.clear();
  }
});

test('nor does one failed request of many lose what the others say, though they answer after it', async () => {
  const ids = Array.from({ length: 60 }, (_, i) => `r${i}`);
  for (const read of [fetchListedHintos, fetchListedFlags]) {
    const second = later();
    setSupabase(
      fakeSupabase(({ filters }) => {
        const asked = filters.find(([op]) => op === 'in')[2];
        return asked.includes('r0') ? FAILED : second.promise;
      }).client,
    );
    const client = createQueryClient();
    await assert.rejects(hear(client, (tell) => read(ids, tell)));
    assert.deepEqual(howKept(client), {});
    second.answer({ data: ids.slice(51).map((id) => ({ id, events: [] })) });
    await settled();
    assert.deepEqual(howKept(client), { r50: 'refused' }, read.name);
    client.clear();
  }
});

test('either half of the list is heard though the other fails, before it or after', async () => {
  const readList = async (client, answers) => {
    setSupabase(
      fakeSupabase(({ filters }) => answers[filters.some(([op]) => op === 'not') ? 1 : 0]).client,
    );
    await assert.rejects(hear(client, (tell) => fetchContributions(30, false, tell)));
    await settled();
  };
  const client = createQueryClient();
  await readList(client, [FAILED, { data: [{ id: 'a' }] }]);
  assert.deepEqual(howKept(client), { a: 'withdrawn' });
  // The available half says yes, and the other fails.
  await readList(client, [{ data: [{ id: 'a' }] }, FAILED]);
  assert.deepEqual(howKept(client), {});
  const slow = later();
  await readList(client, [FAILED, slow.promise]);
  slow.answer({ data: [{ id: 'b' }] });
  await settled();
  assert.deepEqual(howKept(client), { b: 'withdrawn' });
  client.clear();
});

test('a deleted recording stays gone, whatever a read begun before says', async () => {
  const client = createQueryClient();
  await hear(client, async (tell) => {
    forgetRecording(client, 'a');
    tell({ available: ['a'] });
  });
  assert.deepEqual(howKept(client), { a: 'gone' });
  client.clear();
});

const heldOf = (days, showHidden) => ({ asked: { days, showHidden }, list: list([]) });

test('what is held stands in for a list never read: the most of its period, hidden if asked for', () => {
  const held = [heldOf(7, true), heldOf(30, false), heldOf(90, false)];
  assert.deepEqual(standInFor(held, { days: 30, showHidden: true }), held[1].asked);
  assert.deepEqual(standInFor(held.slice(0, 2), { days: 90, showHidden: false }), held[1].asked);
  assert.deepEqual(standInFor(held, { days: 7, showHidden: true }), held[0].asked);
  assert.equal(standInFor([], { days: 7, showHidden: false }), null);
});

test('a longer list says of a shorter period only what is of it', () => {
  const DAY = 86_400_000;
  const held = list([row('new', { receivedAt: 29 * DAY }), row('old', { receivedAt: DAY })], {
    isCut: true,
  });
  const week = narrowedTo(held, 30, 7);
  assert.deepEqual(
    [week.contributions.map((c) => c.id), week.since, week.isCut],
    [['new'], 23 * DAY, false],
  );
  // It is never made to speak for a longer one.
  assert.equal(narrowedTo(held, 30, 90), held);
});

test('a check never answered is given up on, and is neither a yes nor a no', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { client: supabase, log } = fakeSupabase(() => new Promise(() => {}));
    setSupabase(supabase);
    const client = createQueryClient();
    const asked = hear(client, (tell) => isUploadAvailable('open', tell));
    const refused = assert.rejects(asked, {
      message: 'The recording could not be checked: Para did not answer in time. Try again.',
    });
    await settled();
    mock.timers.tick(ANSWER_LIMIT_MS);
    await refused;
    assert.equal(log[0].signal.aborted, true);
    assert.deepEqual(howKept(client), {});
    client.clear();
  } finally {
    mock.timers.reset();
  }
});
