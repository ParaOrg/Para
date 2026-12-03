// The studio search's store worker (src/features/studio/maps/store-search-service.ts, the handler
// store-search-worker.ts runs): over the real files, every answer it posts, once copied as
// postMessage copies it, is exactly what searchStores gives on the page's thread, in the same
// order; a failed read is read again; and storeAsker (store-asker.ts) keeps one query out at a
// time, skipping to the newest.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/store-search-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { fetchStores, searchStores } =
  await import('../../src/features/studio/maps/store-search-data.ts');
const { storeSearchService } =
  await import('../../src/features/studio/maps/store-search-service.ts');
const { storeAsker, askKey, answerFor } =
  await import('../../src/features/studio/maps/store-asker.ts');

const real = (name) =>
  JSON.parse(readFileSync(new URL(`../../public/data/search/v1/${name}`, import.meta.url)));
const REAL_FILES = {
  '/data/search/v1/osm.json': real('osm.json'),
  '/data/search/v1/overture.json': real('overture.json'),
};
const serve = (files) => async (url) => {
  const body = files[url];
  return body ? { ok: true, json: async () => body } : { ok: false, status: 404 };
};

/** A service whose answers are copied as a worker's postMessage copies them, kept in order. */
const serviceOver = (load) => {
  const answers = [];
  const handle = storeSearchService((message) => answers.push(structuredClone(message)), load);
  return { answers, handle };
};

// Every keystroke of names, a typo, category words and odd input, from three places and none.
const TYPED = ['jollibee', 'mercury drug', '7-eleven', 'purgold', 'botika', 'sari-sari', 'atm'];
const SAMPLE = [
  ...TYPED.flatMap((word) => Array.from({ length: word.length }, (_, i) => word.slice(0, i + 1))),
  'SM',
  'ñ',
  '  ',
  'zzzzqx',
];
const FROMS = [[121.03, 14.65], [120.98, 14.55], [121.06, 14.58], null];

test('over the real files, the worker answers exactly what the page would find', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = serve(REAL_FILES);
  try {
    const { stores } = await fetchStores();
    const { answers, handle } = serviceOver(undefined);
    await handle({ type: 'load' });
    assert.equal(answers[0].type, 'loaded');
    assert.deepEqual(answers[0].attribution, {
      osm: REAL_FILES['/data/search/v1/osm.json'].attribution,
      overture: REAL_FILES['/data/search/v1/overture.json'].attribution,
    });
    let id = 0;
    let listed = 0;
    for (const from of FROMS)
      for (const query of SAMPLE) {
        id += 1;
        await handle({ type: 'search', id, query, from });
        const answer = answers.at(-1);
        assert.equal(answer.type, 'found', `${query}: ${answer.message ?? ''}`);
        assert.equal(answer.id, id);
        const expected = searchStores(query, stores, from);
        assert.deepEqual(answer.matches, expected, `"${query}" from ${from}`);
        listed += expected.length;
      }
    assert.ok(listed > SAMPLE.length * FROMS.length * 4, `${listed} results compared`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a failed read answers load-failed, and the next load reads again', async () => {
  let reads = 0;
  const { answers, handle } = serviceOver(async () => {
    reads += 1;
    if (reads === 1) throw new Error('offline');
    return { stores: [], attribution: { osm: 'o', overture: 'v' } };
  });
  await handle({ type: 'load' });
  assert.deepEqual(answers.at(-1), { type: 'load-failed', message: 'offline' });
  await handle({ type: 'load' });
  assert.deepEqual(answers.at(-1), { type: 'loaded', attribution: { osm: 'o', overture: 'v' } });
  await handle({ type: 'search', id: 1, query: 'x', from: null });
  assert.deepEqual(answers.at(-1), { type: 'found', id: 1, matches: [] });
  assert.equal(reads, 2, 'read once more after the failure, then kept');
});

test('storeAsker keeps one query out, skips to the newest, and asks a repeat once', async () => {
  const sent = [];
  const answered = [];
  const finds = [];
  const ask = storeAsker(
    (query) =>
      new Promise((resolve) => {
        sent.push(query);
        finds.push(() => resolve([{ spot: { id: query }, distanceM: null }]));
      }),
    (answer) => answered.push(answer.key),
    (error) => assert.fail(error),
  );
  const asking = (query) => ({ key: askKey(query, null), query, from: null });
  ask(asking('j'));
  ask(asking('j'));
  ask(asking('jo'));
  ask(asking('jol'));
  assert.deepEqual(sent, ['j'], 'one out at a time, a repeat not sent');
  finds.shift()();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(sent, ['j', 'jol'], 'then the newest only: "jo" skipped');
  finds.shift()();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(answered, [askKey('j', null), askKey('jol', null)]);
  assert.notEqual(askKey('j', [1, 2]), askKey('j', [1, 3]), 'where from is part of the key');
});

test("answerFor lists the query's own answer, a related one while it comes, never another query's", () => {
  const spot = (id) => [{ spot: { id, label: id, detail: '', point: [0, 0] }, distanceM: null }];
  const answer = (query, matches) => ({ key: askKey(query, null), query, matches });
  const held = [answer('jo', spot('jo')), answer('jol', spot('jol')), answer('xq', [])];
  assert.deepEqual(
    answerFor(held, 'jo', null),
    spot('jo'),
    'backspacing back: its own, not the newer "jol"',
  );
  assert.deepEqual(answerFor(held, 'joll', null), spot('jol'), 'typing on: the newest it extends');
  assert.deepEqual(
    answerFor(held, 'j', null),
    spot('jol'),
    'backspacing past: the newest it shortens',
  );
  assert.equal(answerFor(held, 'm', null), null, 'unrelated: still coming, never "jo"\'s stores');
  assert.deepEqual(answerFor(held, 'xq', null), [], 'its own empty answer: none');
  assert.deepEqual(answerFor(held, 'xqz', null), [], 'typing on past no stores: still none');
  assert.deepEqual(
    answerFor(held, 'jo', [1, 2]),
    spot('jo'),
    'asked from elsewhere: the same words first, at their older distances',
  );
  // "jollibee" answered with stores, then "jollibeez" with none: "jollibeezz" lists none while it
  // comes, never jollibee's stores again.
  const typo = [answer('jollibee', spot('jollibee')), answer('jollibeez', [])];
  assert.deepEqual(answerFor(typo, 'jollibeezz', null), []);
  assert.equal(
    answerFor([answer('jolx', [])], 'jol', null),
    null,
    'an empty longer answer: still coming',
  );
});
