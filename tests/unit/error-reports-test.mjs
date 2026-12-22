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

test('whatever is thrown is taken, and an error whose words throw is let go', async () => {
  standInPage();
  const { reportError, startErrorReports } = await loadReporter();
  const sender = standInSender();
  startErrorReports('public-map', sender.load);
  const trap = {
    get message() {
      throw new Error('no words');
    },
  };
  for (const thrown of ['words', null, undefined, 7, { place: 'Quiapo' }, trap])
    reportError(thrown, 'rejection');
  await settled();
  // An object that is no error has no message, and what it holds is never read out.
  assert.deepEqual(
    sender.taken.map(({ message, count }) => [message, count]),
    [
      ['words', 1],
      ['', 4],
    ],
  );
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
