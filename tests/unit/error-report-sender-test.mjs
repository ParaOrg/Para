// What the error reporter sends (src/shared/lib/error-report-sender.ts and the packing and device
// class it uses): notes the Worker's schema takes, scrubbed, deduped, packed under its size limit,
// at most 3 sends a visit, and nothing of the commuter's in any of them.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-report-sender-test.mjs
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { nextBatch } from '../../src/shared/lib/error-report-batch.ts';
import { errorReportBatchSchema } from '../../src/shared/lib/error-report-schema.ts';
import { startSending } from '../../src/shared/lib/error-report-sender.ts';
import { settled, standInPage } from './error-page-stand-in.mjs';

const OWN_FRAME =
  'at draw (https://staging-para.para-ph-info.workers.dev/assets/shared-Ab12Cd34.js:3:4567)';

const failure = (message, more = {}) => ({
  kind: 'error',
  name: 'TypeError',
  message,
  stack: `TypeError: ${message}\n    ${OWN_FRAME}`,
  count: 1,
  firstAfterS: 41,
  ...more,
});

/** Failures whose words differ by letters: the scrub leaves those, and may take a number out. */
const failures = (count, more) =>
  Array.from({ length: count }, (_, at) => failure(`part ${'abcdefghijklmn'[at]} broke`, more));

/** Every note sent, each send checked as the Worker checks it. */
const notesIn = (sent) =>
  sent.flatMap(({ to, body }) => {
    assert.equal(to, '/api/errors');
    assert.ok(new TextEncoder().encode(body).length < 8000);
    return errorReportBatchSchema.parse(JSON.parse(body)).notes;
  });

beforeEach(() => {
  globalThis.__PARA_BUILD__ = '6075e720bf';
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => mock.timers.reset());

test('a note is sent 5 seconds after the first, with the fields the spec names and no other', () => {
  const page = standInPage({ device: { memory: 8 } });
  startSending('public-map', [failure('cannot draw')]);
  mock.timers.tick(4999);
  assert.equal(page.sent.length, 0);
  mock.timers.tick(1);
  assert.equal(page.sent.length, 1);
  assert.equal(page.sent[0].by, 'beacon');
  assert.deepEqual(JSON.parse(page.sent[0].body), {
    notes: [
      {
        page: 'public-map',
        kind: 'error',
        name: 'TypeError',
        message: 'cannot draw',
        stack: 'at draw (/assets/shared-Ab12Cd34.js:3:4567)',
        build: '6075e720bf',
        count: 1,
        firstAfterS: 41,
        device: {
          pixelRatio: '2',
          pointer: 'coarse',
          memory: '≥8',
          gpu: 'unknown',
          isInstalled: false,
        },
      },
    ],
  });
  notesIn(page.sent);
});

test('nothing of where, what was typed, the address or storage is ever in what is sent', () => {
  const page = standInPage({
    address: '/?q=Quiapo+Church&at=14.5995,120.9842&studio-public=1#access_token=eyJsecret.part.x',
  });
  const report = startSending('public-map', []);
  const leaks = [
    'no route from 14.5995, 120.9842 to 14.65,121.03',
    'bounds {"lat":14.5995124,"lng":120.9842195}',
    'row 3f2b8c1e-9d4a-4b6f-8a7e-0c1d2e3f4a5b is missing',
    'GET https://staging-para.para-ph-info.workers.dev/?q=Quiapo+Church#access_token=eyJsecret.part.x failed',
    'fetch /data/search/streets/quiapo.json?near=14.5995 failed',
    'no match for "Quiapo Church" near \u201cEspa\u00f1a\u201d',
    'signed in as juan.delacruz@example.com, 0917 123 4567',
  ];
  leaks.forEach((message, at) =>
    report(
      failure(message, {
        kind: ['error', 'rejection', 'boundary', 'preload'][at % 4],
        stack: `TypeError: ${message}\n    at find (https://staging-para.para-ph-info.workers.dev/?q=Quiapo+Church:1:2)\n    ${OWN_FRAME}`,
      }),
    ),
  );
  page.hide();
  const notes = notesIn(page.sent);
  assert.equal(notes.length, leaks.length);
  const everything = page.sent.map(({ body }) => body).join('\n');
  assert.doesNotMatch(
    everything,
    /14\.|120\.|121\.|quiapo|church|espa|juan|example\.com|0917|3f2b8c1e|access_token|eyJ|studio-public|\?q=|near=/i,
  );
  assert.deepEqual(page.stored, []);
});

test('the same failure is one note whose count goes up to 50, even where only the numbers differ', () => {
  const page = standInPage();
  const report = startSending('studio', [failure('lost at 14.5995, 120.9842', { count: 3 })]);
  report(failure('lost at 14.6512, 121.0321'));
  for (let at = 0; at < 60; at += 1) report(failure('again', { kind: 'rejection' }));
  report(failure('again'));
  page.hide();
  assert.deepEqual(
    notesIn(page.sent).map(({ kind, count }) => [kind, count]),
    [
      ['error', 4],
      ['rejection', 50],
      ['error', 1],
    ],
  );
});

test('a visit sends at most 10 different notes, 5 at a time', () => {
  const page = standInPage();
  startSending('public-map', failures(14));
  mock.timers.tick(5000);
  assert.equal(notesIn(page.sent).length, 5);
  mock.timers.tick(5000);
  assert.equal(notesIn(page.sent).length, 10);
  mock.timers.tick(60_000);
  page.hide();
  assert.equal(page.sent.length, 2);
});

test('a visit makes at most 3 sends, and a note once sent is not sent again', () => {
  const page = standInPage();
  const report = startSending('public-map', []);
  for (const next of failures(5)) {
    report(next);
    report(next);
    mock.timers.tick(5000);
  }
  page.hide();
  assert.equal(page.sent.length, 3);
  assert.equal(new Set(notesIn(page.sent).map(({ message }) => message)).size, 3);
});

test('a page that hides sends all that waits at once; one already hidden does so on starting', () => {
  const page = standInPage();
  startSending('public-map', failures(7));
  page.hide();
  assert.deepEqual(
    page.sent.map(({ body }) => JSON.parse(body).notes.length),
    [5, 2],
  );
  const hidden = standInPage();
  hidden.document.visibilityState = 'hidden';
  startSending('public-map', failures(1));
  assert.equal(hidden.sent.length, 1);
});

test('five of the longest notes in another script are split across sends', () => {
  const page = standInPage();
  const frames = Array.from(
    { length: 12 },
    (_, at) =>
      `at ${'f'.repeat(59)}${at % 10} (https://staging-para.para-ph-info.workers.dev/assets/${'a'.repeat(80)}.js:1:${at})`,
  ).join('\n');
  const long = [...'ᜀᜁᜂᜃᜄ'].map((letter) => failure(`${letter} ᜉᜇ `.repeat(80), { stack: frames }));
  startSending('public-map', long);
  page.hide();
  const notes = notesIn(page.sent);
  assert.ok(page.sent.length > 1);
  assert.equal(notes.length, 5);
  for (const { message } of notes) assert.equal(message.length, 300);
});

test('a note too big on its own loses its stack, then its message, until it fits', () => {
  standInPage();
  const [note] = nextBatch([{ message: 'short', stack: 'ᜀ'.repeat(9000) }]);
  assert.equal(note.message, 'short');
  assert.ok(note.stack.length > 0 && note.stack.length < 9000);
  const [cut] = nextBatch([{ message: 'ᜀ'.repeat(9000), stack: 'at draw' }]);
  assert.ok(cut.message.length > 0 && cut.message.length < 9000);
  assert.ok(new TextEncoder().encode(JSON.stringify({ notes: [cut] })).length < 8000);
});

test('a name that is not an identifier is sent as Error', () => {
  const page = standInPage();
  const names = ['Quiapo Church', '', '14.5995', 'x'.repeat(61), 'DOMException'];
  const waiting = names.map((name, at) => ({ ...failures(5)[at], name }));
  startSending('public-map', waiting);
  page.hide();
  assert.deepEqual(
    notesIn(page.sent).map(({ name }) => name),
    ['Error', 'Error', 'Error', 'Error', 'DOMException'],
  );
});

test("an extension's error, another site's and the ResizeObserver one are dropped", () => {
  const page = standInPage();
  startSending('public-map', [
    failure('x', { stack: 'TypeError: x\n    at chrome-extension://abcdef/content.js:1:2' }),
    failure('Script error.', { stack: '' }),
    failure('ResizeObserver loop completed with undelivered notifications.', { stack: '' }),
  ]);
  mock.timers.tick(5000);
  page.hide();
  assert.deepEqual(page.sent, []);
});

test('the device is told in coarse sizes', () => {
  const classOf = (device) => {
    const page = standInPage({ device });
    startSending('public-map', [failure('x')]);
    page.hide();
    return notesIn(page.sent)[0].device;
  };
  const ratios = [1, 1.1, 1.5, 1.74, 2, 2.625, 3.5];
  assert.deepEqual(
    ratios.map((pixelRatio) => classOf({ pixelRatio }).pixelRatio),
    ['1', '1', '1.5', '1.5', '2', '3', '3'],
  );
  assert.deepEqual(
    [undefined, 0.5, 2, 4, 8, 32].map(
      (memory) => classOf(memory === undefined ? {} : { memory }).memory,
    ),
    ['unknown', '≤2', '≤2', '4', '≥8', '≥8'],
  );
  const installed = classOf({ '(pointer: coarse)': false, '(display-mode: standalone)': true });
  assert.equal(installed.pointer, 'fine');
  assert.equal(installed.isInstalled, true);
});

test('a beacon refused or missing falls back to a request that outlives the page', async () => {
  const refusals = [
    () => false,
    () => {
      throw new TypeError('Illegal invocation');
    },
  ];
  for (const beacon of refusals) {
    const page = standInPage({ beacon });
    startSending('public-map', [failure('x')]);
    page.hide();
    await settled();
    assert.deepEqual(
      page.sent.map(({ by }) => by),
      ['beacon', 'fetch'],
    );
    assert.equal(page.sent[1].method, 'POST');
    assert.equal(page.sent[1].keepalive, true);
    notesIn(page.sent);
  }
});

test('a request that fails too is let go: not retried, not reported, not logged', async () => {
  const logged = ['log', 'warn', 'error'].map((level) => mock.method(console, level, () => {}));
  const rejections = [];
  const hear = (reason) => rejections.push(reason);
  process.on('unhandledRejection', hear);
  const failing = [
    () => Promise.reject(new TypeError('Failed to fetch')),
    () => {
      throw new TypeError('no fetch');
    },
  ];
  for (const request of failing) {
    const page = standInPage({ beacon: () => false, request });
    startSending('public-map', [failure('x')]);
    mock.timers.tick(5000);
    await settled();
    mock.timers.tick(60_000);
    page.hide();
    await settled();
    assert.equal(page.sent.length, 2);
  }
  process.off('unhandledRejection', hear);
  assert.deepEqual(rejections, []);
  for (const { mock: calls } of logged) assert.equal(calls.callCount(), 0);
  mock.restoreAll();
});
