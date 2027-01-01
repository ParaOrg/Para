// The page's error reporter (src/shared/lib/error-reports.ts): what it hears, that what failed waits
// in memory and goes nowhere until the sender's chunk is here, and that a sender that never comes
// ends in silence. What the sender makes of it is error-report-sender-test.mjs's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-reports-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, mock, test } from 'node:test';

import { settled, standInPage } from './error-page-stand-in.mjs';

let loads = 0;
/** The module as a new page loads it: its state is the page's own. */
const loadReporter = () => {
  loads += 1;
  return import(`../../src/shared/lib/error-reports.ts?page=${loads}.ts`);
};

/** A sender that keeps what it is handed, and how often it was asked for. */
function standInSender() {
  const taken = [];
  const asked = { times: 0, pages: [] };
  const load = () => {
    asked.times += 1;
    return Promise.resolve({
      startSending: (page, waiting) => {
        asked.pages.push(page);
        taken.push(...waiting);
        return (failure) => taken.push(failure);
      },
    });
  };
  return { taken, asked, load };
}

afterEach(() => mock.restoreAll());

test('a host with no channel is not listened to, and nothing is ever fetched', async () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'www.para-commute.org']) {
    const page = standInPage({ host });
    const { reportError, startErrorReports } = await loadReporter();
    const sender = standInSender();
    startErrorReports('public-map', sender.load);
    reportError(new Error('lost'), 'boundary');
    page.fire('load', {});
    await settled();
    assert.deepEqual(page.listenedTo(), [], host);
    assert.equal(sender.asked.times, 0, host);
  }
});

test('it can be imported where there is no window, as the publish does', async () => {
  delete globalThis.window;
  const { reportError, startErrorReports } = await loadReporter();
  startErrorReports('public-map', () => assert.fail('fetched'));
  reportError(new Error('lost'), 'data');
});

test('listening starts as the module loads; what fails before the page starts it waits', async () => {
  const page = standInPage();
  const { startErrorReports } = await loadReporter();
  assert.deepEqual(page.listenedTo(), ['error', 'unhandledrejection', 'vite:preloadError']);
  page.fire('error', { error: new TypeError('early'), message: 'Uncaught TypeError: early' });
  const sender = standInSender();
  startErrorReports('studio', sender.load);
  assert.equal(sender.asked.times, 1, 'fetched at once: a failure waits');
  await settled();
  assert.deepEqual(sender.asked.pages, ['studio']);
  assert.equal(sender.taken.length, 1);
  assert.equal(sender.taken[0].name, 'TypeError');
  assert.equal(sender.taken[0].message, 'early');
});

// Read as text: Node cannot load a page's main.tsx, and the reporter is off in the browser suites.
// The build proves its chunk runs first, not that the page starts it.
test('each page starts it in its first import, ahead of every other module', async () => {
  const page = standInPage();
  for (const [folder, name] of [
    ['public-map', 'public-map'],
    ['studio', 'studio'],
  ]) {
    const read = (file) =>
      readFileSync(new URL(`../../src/app/${folder}/${file}`, import.meta.url), 'utf8');
    assert.match(read('main.tsx'), /^(?:\/\/.*\n)*import '\.\/start-error-reports';\n/);
    assert.match(read('start-error-reports.ts'), new RegExp(`startErrorReports\\('${name}'\\);`));
  }
  await import('../../src/app/public-map/start-error-reports.ts');
  assert.ok(page.listenedTo().includes('load'), 'started: it waits for the page to load');
});

test('with nothing wrong, the sender is fetched once the page has loaded and is idle', async () => {
  const page = standInPage();
  const { startErrorReports } = await loadReporter();
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  assert.equal(sender.asked.times, 0);
  page.fire('load', {});
  assert.equal(sender.asked.times, 0);
  page.beIdle();
  assert.equal(sender.asked.times, 1);
});

test('where the browser cannot say it is idle (Safari), a timer stands in', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const page = standInPage({ hasIdle: false });
  const { startErrorReports } = await loadReporter();
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  page.fire('load', {});
  mock.timers.tick(2000);
  assert.equal(sender.asked.times, 1);
  mock.timers.reset();
});

test('each listener names its kind, and once the sender is here a failure goes straight to it', async () => {
  const page = standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  page.fire('error', { error: null, message: 'Script error.' });
  await settled();
  page.fire('unhandledrejection', { reason: new RangeError('rejected') });
  page.fire('vite:preloadError', { payload: new TypeError('gone'), defaultPrevented: false });
  reportError(new Error('render'), 'boundary');
  assert.deepEqual(
    sender.taken.map(({ kind, message }) => `${kind}: ${message}`),
    ['error: Script error.', 'rejection: rejected', 'preload: gone', 'boundary: render'],
  );
  assert.equal(sender.asked.times, 1);
});

test("the usage counts' sender lost is not worth a report", async () => {
  const page = standInPage();
  const { startErrorReports } = await loadReporter();
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  const lost = new TypeError('Failed to fetch /assets/usage-count-sender-CBZAto_X.js');
  page.fire('vite:preloadError', { payload: lost });
  await settled();
  assert.equal(sender.asked.times, 0, 'nothing waits');
});

test('at most 10 different failures wait; the same one again counts up', async () => {
  const page = standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  for (let at = 0; at < 14; at += 1) reportError(new Error(`failure ${at}`), 'error');
  for (let at = 0; at < 3; at += 1) reportError(new Error('failure 2'), 'error');
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  await settled();
  assert.equal(sender.taken.length, 10);
  assert.equal(sender.taken[2].count, 4);
  assert.ok(page.sent.length === 0);
});

/** What the real sender sends for the failures `fail` causes on a page. */
async function sentFor(fail) {
  globalThis.__PARA_BUILD__ = 'local';
  const page = standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  startErrorReports('public-map', () => import('../../src/shared/lib/error-report-sender.ts'));
  fail(page, reportError);
  await settled();
  await import('../../src/shared/lib/error-report-sender.ts');
  await settled();
  page.hide();
  const bodies = page.sent.map(({ body }) => body);
  return { text: bodies.join(''), notes: bodies.flatMap((body) => JSON.parse(body).notes) };
}

test('of what is thrown that is no Error, only its type is sent', async () => {
  const thrown = [
    { id: 7, name: 'Quiapo', message: 'Quiapo Church' },
    {
      name: 'juan.delacruz',
      stack: 'at juan (https://staging-para.para-ph-info.workers.dev/assets/a.js:1:2)',
    },
    { name: 'eyJhbGciOi.abc.def' },
    'Quiapo Church',
    '',
    null,
    undefined,
    1234,
    () => 'Quiapo',
  ];
  const { notes, text } = await sentFor((page) => {
    for (const reason of thrown) page.fire('unhandledrejection', { reason });
  });
  assert.doesNotMatch(text, /quiapo|juan|eyJ|1234/i);
  assert.deepEqual(
    notes.map(({ name, message, stack, count }) => [name, message, stack, count]),
    [
      ['Error', 'not an Error: object', '', 3],
      ['Error', 'not an Error: string', '', 2],
      ['Error', 'not an Error: null', '', 1],
      ['Error', 'not an Error: undefined', '', 1],
      ['Error', 'not an Error: number', '', 1],
      ['Error', 'not an Error: function', '', 1],
    ],
  );
});

test("a thrown string does not come back in through the browser's own message", async () => {
  const { notes, text } = await sentFor((page) => {
    page.fire('error', { error: 'Quiapo Church', message: 'Uncaught Quiapo Church' });
    // No error where another world's script threw it (an extension's): Chrome, Firefox, Safari.
    page.fire('error', { error: null, message: 'Uncaught Quiapo Church' });
    page.fire('error', { error: undefined, message: 'uncaught exception: Quiapo Church' });
    page.fire('error', { error: null, message: 'Quiapo Church' });
  });
  assert.doesNotMatch(text, /quiapo/i);
  assert.deepEqual(
    notes.map(({ message }) => message),
    ['not an Error: string', 'not an Error: null', 'not an Error: undefined'],
  );
});

test("the browser's own message is kept where there is no error, scrubbed", async () => {
  const { notes } = await sentFor((page) => {
    page.fire('error', { error: null, message: 'Uncaught TypeError: no "Quiapo" at 14.5995' });
    page.fire('error', { error: null, message: 'Error: out of memory' });
    page.fire('error', { error: null, message: 'Script error.' });
    page.fire('error', { error: null, message: 'ResizeObserver loop limit exceeded' });
  });
  assert.deepEqual(
    notes.map(({ message }) => message),
    ['Uncaught TypeError: no "…" at <n>', 'Error: out of memory'],
  );
});

test("an Error's own name is sent only as a plain word; a DOMException is an Error", async () => {
  const named = (name) => Object.assign(new Error(`${name.length} long`), { name });
  const { notes } = await sentFor((_page, reportError) => {
    for (const name of ['juan.delacruz', 'eyJhbGciOi.abc.def', 'a1b2c3d4e5', 'x'.repeat(41)])
      reportError(named(name), 'error');
    reportError(named('PostgrestError'), 'error');
    reportError(new globalThis.DOMException('stopped', 'AbortError'), 'error');
  });
  assert.deepEqual(
    notes.map(({ name }) => name),
    ['Error', 'Error', 'Error', 'Error', 'PostgrestError', 'AbortError'],
  );
});

test('an error whose words throw when read is let go', async () => {
  const trap = new Error();
  Object.defineProperty(trap, 'message', {
    get() {
      throw new Error('no words');
    },
  });
  const { notes } = await sentFor((_page, reportError) => reportError(trap, 'rejection'));
  assert.deepEqual(notes, []);
});

test('a sender that cannot be fetched ends it: dropped, not logged, not asked for again', async () => {
  const logged = ['log', 'warn', 'error'].map((level) => mock.method(console, level, () => {}));
  const page = standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  let asked = 0;
  const gone = new TypeError('Failed to fetch dynamically imported module');
  startErrorReports('public-map', () => {
    asked += 1;
    // Vite tells the page about the chunk before the import itself rejects.
    page.fire('vite:preloadError', { payload: gone });
    return Promise.reject(gone);
  });
  reportError(new Error('first'), 'error');
  await settled();
  reportError(new Error('second'), 'error');
  page.fire('vite:preloadError', { payload: gone });
  page.fire('load', {});
  page.beIdle();
  page.hide();
  await settled();
  assert.equal(asked, 1);
  assert.deepEqual(page.sent, []);
  assert.deepEqual(page.stored, []);
  for (const { mock: calls } of logged) assert.equal(calls.callCount(), 0);
});

test('a page closed before the sender came sends nothing, raw or not', async () => {
  const page = standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  startErrorReports('public-map', () => new Promise(() => {}));
  reportError(new Error('at 14.5995, 120.9842'), 'error');
  page.hide();
  await settled();
  assert.deepEqual(page.sent, []);
  assert.deepEqual(page.stored, []);
});

test('with the real sender: caught raw, sent scrubbed', async () => {
  globalThis.__PARA_BUILD__ = 'local';
  const page = standInPage({ address: '/?q=Quiapo#secret' });
  const { startErrorReports } = await loadReporter();
  page.fire('error', { error: new Error('no way to "Quiapo" from 14.5995, 120.9842') });
  startErrorReports('public-map');
  await import('../../src/shared/lib/error-report-sender.ts');
  await settled();
  page.hide();
  assert.equal(page.sent.length, 1);
  const [note] = JSON.parse(page.sent[0].body).notes;
  assert.equal(note.message, 'no way to "…" from <n>');
  assert.doesNotMatch(page.sent[0].body, /quiapo|14\.|120\.|secret/i);
});
