// The contributor page's uploads, driven by a phone: a saved recording goes to
// Para on its own, waits out no signal, survives a lost answer and a double
// tap without being stored twice, and its upload can be removed while the
// phone keeps its copy. Nothing goes, and no ride starts, before the account has
// agreed to the consent step. Supabase is the in-memory stand-in
// (lib/fake-contributions.mjs): nothing reaches a real project.
//
//   cp .env.production .env.local && echo VITE_CONTRIBUTIONS=1 >> .env.local
//                                        (a project URL to stand in for, and uploads on)
//   npm run dev                          (in another terminal)
//   node tests/e2e/upload-test.mjs
//
// PARA_SHOTS=dir keeps screenshots of the list's states at 393×852.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

import { agreeToConsent, consentStep } from './lib/consent-step.mjs';
import { fakeContributions, session } from './lib/fake-contributions.mjs';
import { BASE, bareStyle, harness, nodeFetch } from './lib/harness.mjs';
import { openHistoryThroughAccount } from './lib/open-history.mjs';

const { check, tally } = harness();
const SHOTS = process.env.PARA_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);

const T0 = Date.UTC(2026, 9, 19, 0, 0, 0);
const ACCOUNT_ID = 'cccccccc-0000-4000-8000-000000000001';
const STUDIO_KEY = 'sb-smzwbqxttdyvohuizynl-auth-token';

const GPS = () => {
  const watchers = new Map();
  let nextId = 0;
  window.__locationAsks = 0;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: (ok) => {
        window.__locationAsks += 1;
        watchers.set(++nextId, ok);
        return nextId;
      },
      clearWatch: (id) => watchers.delete(id),
      getCurrentPosition: () => {
        window.__locationAsks += 1;
      },
    },
  });
  window.__fix = (lng, lat, t) =>
    watchers.forEach((ok) =>
      ok({
        timestamp: t,
        coords: { longitude: lng, latitude: lat, accuracy: 5, heading: null, speed: null },
      }),
    );
};

const browser = await chromium.launch();

/**
 * A phone with the stand-in GPS and Supabase; `studioSession` is an editor signed in on the same
 * site. The phone is already signed in to an account, which agreed to recording on another phone:
 * the page is waited on until Start shows. Not `isAgreed`, it was never asked, and the page is
 * waited on until the consent step does. `isLocationGranted`: the site may already read it.
 */
async function phone({ studioSession = false, isAgreed = true, isLocationGranted = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    ...(isLocationGranted && { permissions: ['geolocation'] }),
  });
  const page = await context.newPage();
  await nodeFetch(page);
  await bareStyle(page);
  const fake = await fakeContributions(page);
  // The seeded account is in the database with its name stored: the page opens on Ready.
  fake.users.set(ACCOUNT_ID, {
    email: 'tester@example.com',
    password: 'hunter2hunter2',
    isAccount: true,
    profile: { name: 'Tester', phone: '+639171234567' },
  });
  if (!isAgreed) fake.consents.set(ACCOUNT_ID, []);
  // Cloudflare's Turnstile, standing in: the check passes at once. CI builds this suite with a site key.
  await page.route(/^https:\/\/challenges\.cloudflare\.com\//, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      body: 'window.turnstile={render(e,o){setTimeout(()=>o.callback("turnstile-token"),50);return "w"},remove(){}}',
    }),
  );
  await page.addInitScript(GPS);
  await page.addInitScript(
    // Once per phone: a load after a logout must find nobody signed in.
    ([key, signedIn]) => {
      if (localStorage.getItem('test.was-signed-in')) return;
      localStorage.setItem('test.was-signed-in', '1');
      localStorage.setItem(key, JSON.stringify(signedIn));
    },
    [
      'para.contributor-auth',
      session(ACCOUNT_ID, { email: 'tester@example.com', isAccount: true }),
    ],
  );
  if (studioSession) {
    await page.addInitScript(
      ([key]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, '{"access_token":"editor"}');
      },
      [STUDIO_KEY],
    );
  }
  const errors = [];
  const asked = watchDatabase(page);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${BASE}/contribute/`, { waitUntil: 'load' });
  await (isAgreed ? SCREENS.start(page) : SCREENS.consent(page)).waitFor({ timeout: 30000 });
  return { page, context, fake, errors, asked };
}

/**
 * Counts every request the page makes to the database (sign-in, identity, reads or sends), but not
 * the account's own profile read: the page asks that first, to know the account is done.
 */
function watchDatabase(page) {
  const watch = { count: 0 };
  page.on('request', (request) => {
    const url = request.url();
    if (/\/(auth|rest)\/v1\//.test(url) && !/\/rpc\/get_profile/.test(url)) watch.count += 1;
  });
  return watch;
}

const SCREENS = {
  signIn: (page) => page.getByRole('heading', { name: 'Welcome Contributor', level: 1 }),
  start: (page) => page.getByRole('button', { name: 'Start Tracking' }),
  consent: consentStep,
  earlier: (page) => page.getByRole('heading', { name: /earlier recordings? too\?/ }),
};

/** Logs out through Account, and waits for Sign in. */
async function logOut(page) {
  await page
    .getByRole('navigation', { name: 'Screens' })
    .getByRole('button', { name: 'Account' })
    .click();
  await page.getByRole('button', { name: 'Logout' }).click();
  await page
    .getByRole('alertdialog', { name: 'Are you sure you want to logout?' })
    .getByRole('button', { name: 'Logout' })
    .click();
  await SCREENS.signIn(page).waitFor({ timeout: 15000 });
}

async function signIn(page, email) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('hunter2hunter2');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Puts saved recordings straight into the phone's database, as an earlier visit would have left them. */
async function seed(page, recordings) {
  await page.evaluate(
    (rows) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('para-contribute');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['recordings', 'fixes'], 'readwrite');
          for (const { recording, fixes } of rows) {
            tx.objectStore('recordings').put(recording);
            for (const fix of fixes) tx.objectStore('fixes').put(fix);
          }
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    recordings,
  );
}

/** A saved recording of `count` fixes heading north from Fairview, a fix a second, 8 m apart. */
function savedRide(
  id,
  startedAt,
  { count = 30, upload, name = 'Fairview', isEarlier = false, consentVersion = 3 } = {},
) {
  const fixes = Array.from({ length: count }, (_, seq) => ({
    recordingId: id,
    seq,
    time: startedAt + seq * 1000,
    lng: 121.05,
    lat: 14.7 + (seq * 8) / 111_320,
    accuracyM: 5,
  }));
  const end = startedAt + count * 1000;
  const recording = {
    version: 1,
    id,
    status: 'saved',
    startedAt,
    stoppedAt: end,
    savedAt: end + 5000,
    gaps: [],
    startPointName: name,
    endPointName: 'Cubao',
    description: '',
    rideKind: 'Jeep',
    // A recording carries the version of the terms it was made under; one from the first text has none.
    ...(isEarlier ? {} : { consentVersion }),
    ...(upload ? { upload } : {}),
  };
  return { recording, fixes };
}

/** What the phone's database holds for a recording: its upload mark, or 'gone'. */
const storedUpload = (page, id) =>
  page.evaluate(
    (key) =>
      new Promise((resolve) => {
        const open = indexedDB.open('para-contribute');
        open.onsuccess = () => {
          const get = open.result.transaction('recordings').objectStore('recordings').get(key);
          get.onsuccess = () => {
            open.result.close();
            resolve(get.result ? (get.result.upload?.state ?? 'none') : 'gone');
          };
        };
      }),
    id,
  );

const row = (page, name) => page.getByRole('listitem').filter({ hasText: name });
// textContent, not innerText: History's cards are content-visibility: auto, and for the frame after
// History is shown again (ride sheet closed) a card's rendering is skipped and innerText reads ''.
const statusOf = async (page, name) =>
  ((await row(page, name).locator('[aria-live]').textContent()) ?? '').trim();
/** The History screen, opened through Account's Your recordings unless it is already showing. */
const openHistory = async (page) => {
  const heading = page.getByRole('heading', { level: 1, name: 'History' });
  const accountTab = page
    .getByRole('navigation', { name: 'Screens' })
    .getByRole('button', { name: 'Account' });
  // A reload on #history lands on the screen itself; otherwise Account opens it.
  await heading.or(accountTab).first().waitFor({ timeout: 10000 });
  if (await heading.isVisible()) return;
  await openHistoryThroughAccount(page);
};
/** A card opened: its ride's screen, with the sheet folded. */
const openRide = async (page, name) => {
  await row(page, name).locator('[data-ride-card]').click();
  await page.getByTestId('dock-handle').waitFor();
};
/**
 * The ride's sheet raised to full height, so its Status row and Delete this record can be
 * reached: it opens at Low, and each tap on its handle steps a third.
 */
const raiseSheet = async (page) => {
  const sheet = page.locator('[data-snap]', { has: page.getByTestId('dock-handle') }).first();
  for (let i = 0; i < 4 && (await sheet.getAttribute('data-snap')) !== 'full'; i++) {
    await page.getByTestId('dock-handle').click();
    await page.waitForTimeout(400);
  }
  await page.getByRole('button', { name: 'Delete this record' }).waitFor();
};
const deleteQuestion = (page) =>
  page.getByRole('alertdialog', { name: 'You want to remove this recording?' });
/** Delete this record asked and confirmed on the open ride's sheet: back on History. */
const deleteRecord = async (page) => {
  await raiseSheet(page);
  await page.getByRole('button', { name: 'Delete this record' }).click();
  await deleteQuestion(page).getByRole('button', { name: 'Delete this record' }).click();
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
};
/** The open ride's Status row button: Tap to upload, or Tap retry upload. */
const rideStatusButton = (page) =>
  page.getByRole('button', { name: /^(Tap to upload|Tap retry upload), / });
/** Waits for the card named `name` whose status line, the one under its date, matches `pattern`. */
const waitForStatus = async (page, name, pattern) => {
  await openHistory(page);
  return page.waitForFunction(
    ([n, p]) =>
      [...document.querySelectorAll('li')].some(
        (li) =>
          li.textContent.includes(n) &&
          new RegExp(p).test(li.querySelector('[aria-live]')?.textContent ?? ''),
      ),
    [name, pattern.source],
    { timeout: 15000 },
  );
};
const UPLOADED = /^Uploaded$/;
/** Whether the stand-in has received the ride saved with this start, within `ms`. */
const isReceived = async (fake, startName, ms = 15000) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if ([...fake.rows.values()].some((row) => row.recording.start_name === startName)) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
};
const NO_SIGNAL = /^Waiting for signal$/;
/** A true failure's status line, which is its retry button. */
const retryButton = (page, name) =>
  row(page, name).getByRole('button', { name: /^Tap retry upload, / });

// ------------------------------------------------- record, save, uploaded
{
  const { page, fake, errors } = await phone({ studioSession: true });
  const studioBefore = await page.evaluate((k) => localStorage.getItem(k), STUDIO_KEY);
  await page.getByRole('button', { name: 'Start Tracking' }).click();
  for (let s = 0; s < 20; s += 1) {
    await page.evaluate(
      ([t, lat]) => window.__fix(121.05, lat, t),
      [T0 + s * 1000, 14.7 + (s * 8) / 111_320],
    );
  }
  await page.getByRole('button', { name: 'Flag a stop' }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByLabel('Start point name').fill('SM Fairview');
  await page.getByRole('button', { name: 'Save recording' }).click();
  const recorded = page.getByTestId('toast').filter({ hasText: 'Route recorded' });
  await recorded.waitFor();
  check(
    'saved, the page is back on Record and its toast says the route is on its way to Para',
    (await recorded.innerText()).includes('Thanks! It’s on its way to Para.') &&
      (await page.getByRole('button', { name: 'Start Tracking' }).count()) === 1,
    await recorded.innerText(),
  );
  await isReceived(fake, 'SM Fairview');
  const [stored] = [...fake.rows.values()];
  check(
    'a saved recording is uploaded on its own, under the current terms (5)',
    fake.rows.size === 1 &&
      fake.saveRequests === 1 &&
      stored.recording.start_name === 'SM Fairview' &&
      stored.recording.consent_version === 5,
    `${fake.rows.size} stored, ${fake.saveRequests} sends`,
  );
  const markEvents = stored.recording.events.filter((e) => e.kind === 'mark');
  check(
    'the upload carries the mark as a mark event: a time and no position, between start and stop',
    markEvents.length === 1 &&
      Object.keys(markEvents[0]).sort().join() === 'at,kind' &&
      stored.recording.events.map((e) => e.kind).join() === 'start,mode,mark,stop,save',
    JSON.stringify(stored.recording.events),
  );
  const [startEvent, modeEvent] = stored.recording.events;
  check(
    '  and the mode it started on: Lakad, at the start',
    modeEvent.to === 'walk' && modeEvent.at === startEvent.at,
    JSON.stringify(modeEvent),
  );
  check(
    '  it went whole: its points, in batches, and the ride kind left blank',
    stored.recording.point_count === 20 &&
      stored.recording.batches.length === 1 &&
      stored.recording.vehicle === null,
    `${stored.recording.point_count} points`,
  );
  // The stand-in holds the row as the request arrives; the phone marks its copy only once the
  // answer is back, and shows Uploaded after that mark is kept.
  await waitForStatus(page, 'SM Fairview', UPLOADED);
  check(
    '  the phone keeps its copy, marked uploaded',
    (await storedUpload(page, stored.recording.id)) === 'uploaded',
  );
  check(
    "  the phone sent as its account, under its own key; the editor's studio session is untouched",
    fake.signIns === 0 &&
      (await page.evaluate((k) => localStorage.getItem(k), STUDIO_KEY)) === studioBefore &&
      (await page.evaluate(() => localStorage.getItem('para.contributor-auth'))) !== null,
  );
  await shot(page, '1-uploaded');
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'SM Fairview', UPLOADED);
  await page.waitForTimeout(500);
  check(
    'after a reload it still reads as uploaded and is not sent again',
    fake.saveRequests === 1 && fake.signIns === 0,
    `${fake.saveRequests} sends`,
  );
  check(
    '  no request left for anything the stand-in does not know',
    fake.unknown.length === 0,
    fake.unknown.join(', '),
  );
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// --------------------------------------- no signal, then back online
{
  const { page, fake } = await phone();
  fake.next.save = 'offline';
  await seed(page, [
    savedRide('aaaaaaaa-0000-4000-8000-000000000001', T0, { name: 'Offline ride' }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Offline ride', NO_SIGNAL);
  await shot(page, '2-no-signal');
  check(
    'with no signal it says it waits for signal, keeps the copy, and offers no retry: it goes on its own',
    fake.rows.size === 0 && (await retryButton(page, 'Offline ride').count()) === 0,
  );
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await waitForStatus(page, 'Offline ride', UPLOADED);
  check(
    '  back online, it is sent on its own, once',
    fake.rows.size === 1 && fake.saveRequests === 2,
  );
}

// ------------------------------------ the answer lost after storing
{
  const { page, fake } = await phone();
  fake.next.save = 'lostAnswer';
  await seed(page, [
    savedRide('aaaaaaaa-0000-4000-8000-000000000002', T0, { name: 'Lost answer' }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Lost answer', NO_SIGNAL);
  check(
    'an answer lost on the way back reads as not uploaded, though Para has it',
    fake.rows.size === 1 &&
      (await storedUpload(page, 'aaaaaaaa-0000-4000-8000-000000000002')) === 'none',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await waitForStatus(page, 'Lost answer', UPLOADED);
  check(
    '  sent again once back online, it is answered "already saved": uploaded, and stored once',
    fake.rows.size === 1 && fake.saveRequests === 2,
    `${fake.rows.size} stored`,
  );
}

// ----------------------------------- one send at a time, whatever the taps
{
  const { page, fake } = await phone();
  fake.next.save = 'hold';
  await seed(page, [savedRide('aaaaaaaa-0000-4000-8000-000000000003', T0, { name: 'Held ride' })]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Held ride', /^Sending…$/);
  for (let i = 0; i < 3; i += 1) {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('online'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
  await page.waitForTimeout(500);
  check(
    'while an upload is in flight, coming online or to the front sends nothing more, and offers no retry',
    fake.saveRequests === 1 && (await retryButton(page, 'Held ride').count()) === 0,
    `${fake.saveRequests} sends`,
  );
  // Deleting would cut the upload short: the ride's Delete this record waits, and nothing is sendable.
  await openRide(page, 'Held ride');
  await raiseSheet(page);
  check(
    "  and the ride's sheet has Delete this record waiting, and no Tap to upload",
    (await page.getByRole('button', { name: 'Delete this record' }).isDisabled()) &&
      (await rideStatusButton(page).count()) === 0,
  );
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
  fake.release();
  await waitForStatus(page, 'Held ride', UPLOADED);
  check('  released, it is uploaded once', fake.rows.size === 1 && fake.saveRequests === 1);
}

// ------------------------------------------------- refused, and day cap
{
  const { page, fake } = await phone();
  fake.next.save = 'bad_points';
  await seed(page, [
    savedRide('aaaaaaaa-0000-4000-8000-000000000004', T0, { name: 'Refused ride' }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Refused ride', /^Tap retry upload$/);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(500);
  check(
    'a refused recording says so, stays on the phone, and is not sent again on its own',
    fake.saveRequests === 1 &&
      (await storedUpload(page, 'aaaaaaaa-0000-4000-8000-000000000004')) === 'none',
    await statusOf(page, 'Refused ride'),
  );
  check(
    "  its status line is the retry button, and its ride's sheet still offers Delete this record",
    (await retryButton(page, 'Refused ride').count()) === 1 &&
      (await (async () => {
        await openRide(page, 'Refused ride');
        await raiseSheet(page);
        const isOffered = await page
          .getByRole('button', { name: 'Delete this record' })
          .isEnabled();
        await page.getByRole('button', { name: 'Close' }).click();
        await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
        return isOffered;
      })()),
  );
  fake.next.save = 'day_cap';
  await retryButton(page, 'Refused ride').click();
  await waitForStatus(page, 'Refused ride', /20 recordings sent today/);
  check('  the day cap says it tries again later', fake.rows.size === 0);
}

// ------------------------------- a ride's own screen: reload, Back, and retry on its Status row
{
  const id = 'aaaaaaaa-0000-4000-8000-000000000030';
  const { page, fake } = await phone();
  fake.next.save = 'bad_points';
  await seed(page, [savedRide(id, T0, { name: 'Own screen ride' })]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Own screen ride', /^Tap retry upload$/);
  await openRide(page, 'Own screen ride');
  const hashOf = () => page.evaluate(() => location.hash);
  check('a ride opens at #ride/ and its id', (await hashOf()) === `#ride/${id}`);
  // A page load sends a ride that has no upload mark again, so the refusal is set once more for it.
  fake.next.save = 'bad_points';
  await page.reload({ waitUntil: 'load' });
  await page.getByTestId('dock-handle').waitFor();
  check('  a reload stays on the ride', (await hashOf()) === `#ride/${id}`);
  await page.goBack();
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
  check('  Back returns to History', (await hashOf()) === '#history');
  await waitForStatus(page, 'Own screen ride', /^Tap retry upload$/);
  await openRide(page, 'Own screen ride');
  await raiseSheet(page);
  const retry = page.getByRole('button', { name: /^Tap retry upload, / });
  check(
    "  its ride's sheet reads Tap retry upload on the Status row, a button",
    (await retry.count()) === 1,
  );
  const sendsBefore = fake.saveRequests;
  await retry.click();
  await page.getByRole('button', { name: 'Close' }).click();
  await waitForStatus(page, 'Own screen ride', UPLOADED);
  check(
    '  Tap retry upload sends it',
    fake.rows.size === 1 && fake.saveRequests === sendsBefore + 1,
  );
}

// ------------------------------- a save refused by Para's checks: said on Record, not only in History
{
  const { page, fake, errors } = await phone();
  fake.next.save = 'bad_points';
  await page.getByRole('button', { name: 'Start Tracking' }).click();
  for (let s = 0; s < 20; s += 1) {
    await page.evaluate(
      ([t, lat]) => window.__fix(121.05, lat, t),
      [T0 + s * 1000, 14.7 + (s * 8) / 111_320],
    );
  }
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByLabel('Start point name').fill('Refused on save');
  await page.getByRole('button', { name: 'Save recording' }).click();
  const recorded = page.getByTestId('toast').filter({ hasText: 'Route recorded' });
  await recorded.waitFor();
  // The refusal comes a moment after the save: it waits its turn behind "Route recorded".
  const failed = page.getByTestId('toast').filter({ hasText: 'Upload didn’t go through' });
  check(
    'a just-saved route refused by Para: back on Record, "Upload didn’t go through" in its own words',
    await failed.waitFor({ timeout: 15000 }).then(
      () => true,
      () => false,
    ),
    await page
      .getByTestId('toast')
      .allInnerTexts()
      .then((texts) => texts.join(' | ')),
  );
  check(
    '  a problem, read at once, with the refusal’s plain words',
    (await failed.getAttribute('data-kind')) === 'problem' &&
      (await failed.innerText()).includes("Para's checks refused this recording.") &&
      (await page.getByRole('alert').filter({ hasText: 'Upload didn’t go through' }).count()) === 1,
    await failed.innerText(),
  );
  check('  no page errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

// -------------------------------------- an upload Para dropped, sent again from its ride's sheet
{
  const id = 'aaaaaaaa-0000-4000-8000-000000000005';
  const { page, fake } = await phone();
  await seed(page, [savedRide(id, T0, { name: 'Remove me' })]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Remove me', UPLOADED);
  // Nothing in the app deletes an upload from Para, so its row goes the way an editor's delete does.
  fake.rows.delete(id);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Remove me', /Removed by an editor/);
  await page.waitForTimeout(500);
  const sendsBefore = fake.saveRequests;
  check('  a reload does not send it again on its own', fake.rows.size === 0 && sendsBefore === 1);
  await openRide(page, 'Remove me');
  await raiseSheet(page);
  await shot(page, '3-tap-to-upload');
  const tapToUpload = page.getByRole('button', { name: /^Tap to upload, / });
  check(
    "  its ride's sheet reads Tap to upload on the Status row, a button",
    (await tapToUpload.count()) === 1,
  );
  await tapToUpload.click();
  await page.getByRole('button', { name: 'Close' }).click();
  await waitForStatus(page, 'Remove me', UPLOADED);
  check('  Tap to upload sends it back', fake.rows.size === 1 && fake.saveRequests === 2);
}

// ------------------------------------------- delete the phone's copy
{
  const uploaded = 'aaaaaaaa-0000-4000-8000-000000000006';
  const local = 'aaaaaaaa-0000-4000-8000-000000000007';
  const { page, fake } = await phone();
  fake.next.save = 'offline';
  await seed(page, [
    savedRide(uploaded, T0, { name: 'Uploaded one' }),
    savedRide(local, T0 + 3_600_000, { name: 'Local one' }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Uploaded one', /^(Uploaded|Waiting for signal)$/);
  await waitForStatus(page, 'Local one', /^(Uploaded|Waiting for signal)$/);
  // Whichever went first met no signal; that one is the one not uploaded.
  const [upName, localName, upId, localId] = fake.rows.has(uploaded)
    ? ['Uploaded one', 'Local one', uploaded, local]
    : ['Local one', 'Uploaded one', local, uploaded];
  await openRide(page, upName);
  await raiseSheet(page);
  await page.getByRole('button', { name: 'Delete this record' }).click();
  const question = deleteQuestion(page);
  await question.waitFor();
  check(
    'Delete this record asks first, and focuses Keep recording',
    (await page.evaluate(() => document.activeElement?.textContent)) === 'Keep recording',
  );
  await shot(page, '4-delete-question');
  await question.getByRole('button', { name: 'Keep recording' }).click();
  await question.waitFor({ state: 'detached' });
  check(
    '  Keep recording deletes nothing, and the ride stays open',
    (await storedUpload(page, upId)) !== 'gone' &&
      (await page.getByRole('button', { name: 'Delete this record' }).count()) === 1,
  );
  await page.getByRole('button', { name: 'Delete this record' }).click();
  await question.waitFor();
  await page.keyboard.press('Escape');
  await question.waitFor({ state: 'detached' });
  check('  Escape does the same', (await storedUpload(page, upId)) !== 'gone');
  await page.getByRole('button', { name: 'Delete this record' }).click();
  await question.getByRole('button', { name: 'Delete this record' }).click();
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
  // Para's copy is never deleted; the id is kept so the account's list does not bring it back.
  await page.waitForFunction(
    (n) => ![...document.querySelectorAll('li')].some((li) => li.textContent.includes(n)),
    upName,
  );
  check(
    "  the phone's copy is gone and so is its card; Para's copy is not, and is not asked to go",
    (await storedUpload(page, upId)) === 'gone' && fake.rows.has(upId) && fake.deleteRequests === 0,
  );
  check(
    '  its id is kept in the phone’s hidden list',
    (
      await page.evaluate(() => JSON.parse(localStorage.getItem('para-hidden-rides') ?? '[]'))
    ).includes(upId),
  );
  check(
    '  two recordings waiting at once sent as the account, with no sign-in of their own',
    fake.signIns === 0,
    `${fake.signIns} sign-ins`,
  );
  await openRide(page, localName);
  await deleteRecord(page);
  await page.waitForFunction(() => document.querySelectorAll('li').length === 0);
  check(
    "  focus lands on History's heading, not the page",
    (await page.evaluate(() => document.activeElement?.textContent)) === 'History',
  );
  check(
    '  one never uploaded is deleted from the phone for good',
    (await storedUpload(page, localId)) === 'gone' && !fake.rows.has(localId),
  );
  // Reloaded, the deleted upload would come back from the account's list, were its id not kept.
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
  await page.waitForTimeout(1500);
  check(
    '  after a reload the deleted upload does not come back',
    (await page.getByRole('listitem').count()) === 0 && fake.rows.has(upId),
  );
}

// ------------------------------------- an upload an editor has deleted
{
  const id = 'aaaaaaaa-0000-4000-8000-000000000009';
  const { page, fake } = await phone();
  await seed(page, [savedRide(id, T0, { name: 'Editor deleted' })]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Editor deleted', UPLOADED);
  fake.rows.delete(id);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Editor deleted', /Removed by an editor/);
  await page.waitForTimeout(500);
  check(
    'an upload an editor deleted reads so on reopening, stays on the phone, and is not sent again',
    fake.saveRequests === 1 && (await storedUpload(page, id)) === 'removed',
  );
}

// ---------------------------------- an upload from an earlier identity
{
  const id = 'aaaaaaaa-0000-4000-8000-000000000008';
  const { page } = await phone();
  await seed(page, [
    savedRide(id, T0, {
      name: 'Old identity',
      upload: { state: 'uploaded', at: T0, by: 'ffffffff-0000-4000-8000-000000000000' },
    }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Old identity', UPLOADED);
  check(
    'an upload made by an earlier identity on this phone reads plain Uploaded, as any upload does',
    (await statusOf(page, 'Old identity')) === 'Uploaded',
  );
  await openRide(page, 'Old identity');
  await raiseSheet(page);
  check(
    "  and its ride's sheet offers Delete this record, and nothing to upload",
    (await page.getByRole('button', { name: 'Delete this record' }).isEnabled()) &&
      (await rideStatusButton(page).count()) === 0,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
  check(
    '  Escape on the ride goes back to History',
    (await row(page, 'Old identity').count()) === 1,
  );
}

// ------------------- the consent step: before Start, before any ask for the location or send
{
  const { page, fake, errors } = await phone({ isAgreed: false });
  const id = 'aaaaaaaa-0000-4000-8000-000000000031';
  await seed(page, [savedRide(id, T0, { name: 'Held back' })]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.consent(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const ticks = page.getByRole('checkbox');
  check(
    'an account that never agreed is asked before Start: no box ticked, no location asked for, nothing sent',
    (await SCREENS.start(page).count()) === 0 &&
      (await ticks.count()) === 3 &&
      (await page.getByRole('checkbox', { checked: true }).count()) === 0 &&
      (await page.evaluate(() => window.__locationAsks)) === 0 &&
      fake.saveRequests === 0,
    `${await ticks.count()} boxes, ${fake.saveRequests} sends`,
  );
  await shot(page, 'consent');
  const agree = page.getByRole('button', { name: 'Agree', exact: true });
  // By the keyboard: it is aria-disabled until the tick, and Playwright's click would wait for it.
  await agree.press('Enter');
  const needsTick = page.getByRole('alert').filter({ hasText: 'To agree, first tick' });
  await needsTick.waitFor();
  check(
    '  Agree without "I am 18 or older" says to tick it, moves there, and agrees to nothing',
    (await page.evaluate(() => document.activeElement?.type)) === 'checkbox' &&
      (await SCREENS.start(page).count()) === 0 &&
      fake.consentsGiven.length === 0,
  );
  await page.getByRole('button', { name: 'I’m under 18' }).click();
  await page.getByRole('heading', { name: 'Recording is for people 18 or older' }).waitFor();
  check(
    '  "I’m under 18" says recording is for adults, and that the ride waiting is safe',
    (await page.getByText('1 recording not sent yet is safe on this phone.').count()) === 1 &&
      (await SCREENS.start(page).count()) === 0,
  );
  await page.getByRole('button', { name: 'I am 18 or older' }).click();
  await SCREENS.consent(page).waitFor();
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.getByRole('heading', { name: 'Recording is off for now' }).waitFor();
  await shot(page, 'consent-not-now');
  await waitForStatus(page, 'Held back', /^Waits until you agree$/);
  check(
    '  "Not now" leaves Account and History open; the ride waits there, still on the phone and unsent',
    fake.saveRequests === 0 && (await storedUpload(page, id)) === 'none',
  );
  // Back on Record: a reload on #history would land on History instead.
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await SCREENS.consent(page).waitFor({ timeout: 30000 });
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check();
  await page.getByRole('checkbox', { name: /sell or license/ }).check();
  // A phone that refuses to keep the answer, as with its storage full.
  await page.evaluate(() => {
    const { setItem } = window.Storage.prototype;
    window.__allowStorage = () => (window.Storage.prototype.setItem = setItem);
    window.Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('para.contributor-consent')) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
  });
  await agree.click();
  await page.getByRole('alert').filter({ hasText: 'couldn’t keep your answer' }).waitFor();
  check(
    '  a phone that cannot keep the answer says so, and nothing is agreed',
    (await SCREENS.start(page).count()) === 0 && fake.consentsGiven.length === 0,
  );
  await page.evaluate(() => window.__allowStorage());
  await agree.click();
  await SCREENS.start(page).waitFor();
  await waitForStatus(page, 'Held back', UPLOADED);
  check(
    '  no tutorial opens by itself for a person with rides on the phone',
    (await page.getByRole('dialog').count()) === 0,
  );
  check(
    '  Agree gives Start, tells Para the choices as ticked, and the ride goes under its own terms (3)',
    JSON.stringify(fake.consentsGiven) ===
      JSON.stringify([
        {
          consent_version: 5,
          is_adult: true,
          may_sell: true,
          may_train: false,
          agree_again: false,
        },
      ]) && [...fake.rows.values()][0]?.recording.consent_version === 3,
    JSON.stringify(fake.consentsGiven),
  );
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await SCREENS.start(page).waitFor({ timeout: 30000 });
  check(
    '  after a reload it is not asked, or told to Para, again',
    (await SCREENS.consent(page).count()) === 0 && fake.consentsGiven.length === 1,
  );
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// ------------------- agreed while Para cannot take it; another tab hears of it
{
  const { page, context, fake } = await phone({ isAgreed: false });
  const id = 'aaaaaaaa-0000-4000-8000-000000000032';
  await seed(page, [savedRide(id, T0, { name: 'Goes later' })]);
  // As on a site opened before the database can hold a consent.
  fake.hasConsentTable = false;
  await page.reload({ waitUntil: 'load' });
  await SCREENS.consent(page).waitFor({ timeout: 30000 });
  const other = await context.newPage();
  await nodeFetch(other);
  await bareStyle(other);
  const otherFake = await fakeContributions(other);
  Object.assign(otherFake, { users: fake.users, consents: fake.consents });
  otherFake.hasConsentTable = false;
  await other.addInitScript(GPS);
  await other.goto(`${BASE}/contribute/`, { waitUntil: 'load' });
  await SCREENS.consent(other).waitFor({ timeout: 30000 });
  await page.bringToFront();
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check();
  await page.getByRole('button', { name: 'Agree', exact: true }).click();
  await SCREENS.start(page).waitFor();
  await SCREENS.start(other).waitFor({ timeout: 15000 });
  check(
    'agreed in one tab, the other tab has Start too',
    (await SCREENS.consent(other).count()) === 0,
  );
  await other.close();
  await waitForStatus(page, 'Goes later', /^Waiting for your agreement to reach Para$/);
  await page.waitForTimeout(1000);
  check(
    '  a yes Para could not take is kept, and no ride goes before Para has it',
    fake.saveRequests === 0 && fake.consentsGiven.length === 0,
  );
  fake.hasConsentTable = true;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await waitForStatus(page, 'Goes later', UPLOADED);
  check(
    '  back online it is told to Para once, then the ride goes',
    fake.consentsGiven.length === 1 && fake.rows.size === 1,
    `${fake.consentsGiven.length} given, ${fake.rows.size} stored`,
  );
}

// ------------- two people on one phone: each ride goes for the one who recorded it, or not at all
{
  const { page, fake, errors } = await phone({ isAgreed: false });
  const id = 'aaaaaaaa-0000-4000-8000-000000000033';
  await seed(page, [savedRide(id, T0, { name: 'Of the first' })]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.consent(page).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Not now' }).click();
  await logOut(page);
  const SECOND_ID = 'cccccccc-0000-4000-8000-000000000003';
  fake.users.set(SECOND_ID, {
    email: 'second@example.com',
    password: 'hunter2hunter2',
    isAccount: true,
    profile: { name: 'Second', phone: '+639181234567' },
  });
  await signIn(page, 'second@example.com');
  await SCREENS.start(page).waitFor({ timeout: 15000 });
  await openHistory(page);
  const waits = page.getByText('1 recording from another account waits on this phone.', {
    exact: false,
  });
  await waits.waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  check(
    "a ride whose rider said Not now is not sent as the next account's, though that one agreed",
    fake.saveRequests === 0 && (await storedUpload(page, id)) === 'none',
    `${fake.saveRequests} sends`,
  );
  check(
    '  and History tells the next account that one waits, and nothing more of it',
    (await row(page, 'Of the first').count()) === 0,
  );
  await shot(page, 'consent-another-account');
  await page
    .getByRole('navigation', { name: 'Screens' })
    .getByRole('button', { name: 'Record' })
    .click();
  await logOut(page);
  await signIn(page, 'tester@example.com');
  await agreeToConsent(page, { isFirst: false });
  await waitForStatus(page, 'Of the first', UPLOADED);
  check(
    '  its rider back, and agreed, it goes as theirs',
    fake.rows.get(id)?.by === ACCOUNT_ID && fake.rows.size === 1,
    fake.rows.get(id)?.by,
  );
  check('  no request the stand-in does not know', fake.unknown.length === 0, fake.unknown.join());
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// ------------- withdrawing: from Account settings, never shown as done before Para says so
{
  const { page, fake, errors } = await phone();
  const sentId = 'aaaaaaaa-0000-4000-8000-000000000034';
  const unsentId = 'aaaaaaaa-0000-4000-8000-000000000035';
  await seed(page, [savedRide(sentId, T0, { name: 'Sent before' })]);
  await page.reload({ waitUntil: 'load' });
  await waitForStatus(page, 'Sent before', UPLOADED);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const openAgreement = async () => {
    await page.evaluate(() => {
      location.hash = '#account-settings';
    });
    await page.getByRole('button', { name: /^Your agreement/ }).click();
    await page.getByRole('heading', { level: 1, name: 'Your agreement' }).waitFor();
  };
  await openAgreement();
  await page.getByRole('heading', { level: 2, name: /^You agreed on / }).waitFor();
  await shot(page, 'agreement');
  await page.getByRole('checkbox', { name: /sell or license/ }).check();
  await page.getByRole('status').filter({ hasText: 'Saved.' }).waitFor();
  check(
    'a free choice changed on Your agreement is told to Para as ticked, and the other not at all',
    JSON.stringify(fake.consentChanges) ===
      JSON.stringify([['set_consent_choices', { may_sell: true }]]),
    JSON.stringify(fake.consentChanges),
  );
  fake.consentChanges.length = 0;

  await button('Withdraw my consent').click();
  const question = page.getByRole('alertdialog', { name: 'Withdraw your consent?' });
  await question.waitFor();
  await shot(page, 'withdraw');
  const isBoxEmpty = !(await question.getByRole('checkbox').isChecked());
  await page.keyboard.press('Escape');
  await question.waitFor({ state: 'detached' });
  check(
    '  Withdraw my consent asks first, its delete box empty; Escape changes nothing, focus back on it',
    isBoxEmpty &&
      fake.consentChanges.length === 0 &&
      (await page.evaluate(() => document.activeElement?.textContent)) === 'Withdraw my consent',
  );
  await button('Withdraw my consent').click();
  await question.getByRole('checkbox').check();
  const isTickNamed = await question
    .getByRole('button', { name: 'Withdraw and delete my rides', exact: true })
    .isVisible();
  await question.getByRole('checkbox').uncheck();
  check('  the button says so when the rides are to be deleted too', isTickNamed);
  fake.next.consentChange = 'offline';
  await question.getByRole('button', { name: 'Withdraw my consent' }).click();
  await question.getByRole('alert').waitFor();
  check(
    '  no answer from Para is said, not shown as withdrawn',
    (await question.getByRole('alert').innerText()).startsWith('Para didn’t answer') &&
      (await page.getByText(/^You withdrew on /).count()) === 0,
  );
  await question.getByRole('button', { name: 'Withdraw my consent' }).click();
  await page.getByRole('heading', { level: 2, name: /^You withdrew on / }).waitFor();
  await shot(page, 'withdrawn');
  check(
    '  tried again, it is withdrawn, and the rides stay on Para, as the box was left empty',
    fake.consentChanges.every(
      ([name, args]) => name === 'withdraw_consent' && args.delete_rides === false,
    ) &&
      fake.rows.has(sentId) &&
      (await storedUpload(page, sentId)) === 'uploaded',
    JSON.stringify(fake.consentChanges),
  );

  await seed(page, [savedRide(unsentId, T0 + 900_000, { name: 'Not sent yet' })]);
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('heading', { name: 'Recording is off' }).waitFor({ timeout: 30000 });
  const sends = fake.saveRequests;
  await waitForStatus(page, 'Not sent yet', /^Waits until you agree$/);
  check(
    '  Record says recording is off, and a ride not sent yet waits on the phone, unsent',
    (await SCREENS.start(page).count()) === 0 &&
      fake.saveRequests === sends &&
      (await storedUpload(page, unsentId)) === 'none',
  );

  await openAgreement();
  fake.consentChanges.length = 0;
  await button('Delete the rides I sent').click();
  const deleteQuestionOpen = page.getByRole('alertdialog', { name: 'Delete the rides you sent?' });
  await deleteQuestionOpen.getByRole('button', { name: 'Keep them' }).click();
  check(
    '  Delete the rides I sent asks first; Keep them deletes nothing',
    fake.consentChanges.length === 0 && fake.rows.has(sentId),
  );
  await button('Delete the rides I sent').click();
  await deleteQuestionOpen.getByRole('button', { name: 'Delete the rides I sent' }).click();
  await page.getByText('The rides you sent are deleted from Para.').waitFor();
  await page.evaluate(() => {
    location.hash = '';
  });
  await waitForStatus(page, 'Sent before', /^Deleted from Para$/);
  await openRide(page, 'Sent before');
  check(
    '  confirmed, they are gone from Para; the phone keeps its copy and does not offer to send it again',
    fake.rows.size === 0 && (await rideStatusButton(page).count()) === 0,
  );

  await openAgreement();
  await button('Read and agree again').click();
  await agreeToConsent(page, { isFirst: false });
  await waitForStatus(page, 'Not sent yet', UPLOADED);
  check(
    '  agreed again, the ride that waited goes, and the deleted one stays out',
    fake.consentsGiven.at(-1)?.agree_again === true &&
      [...fake.rows.keys()].join() === unsentId &&
      /^Deleted from Para$/.test(await statusOf(page, 'Sent before')),
    [...fake.rows.keys()].join(),
  );
  check('  no request the stand-in does not know', fake.unknown.length === 0, fake.unknown.join());
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// ------- a phone whose browser may read the location already: not read before someone agreed
{
  const { page } = await phone({ isAgreed: false, isLocationGranted: true });
  const asks = () => page.evaluate(() => window.__locationAsks);
  await page.waitForTimeout(1500);
  const onConsent = await asks();
  await page.getByRole('button', { name: 'Not now' }).click();
  await logOut(page);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.signIn(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const onSignIn = await asks();
  check(
    'with the location already allowed, neither the consent step nor Sign in reads it',
    onConsent === 0 && onSignIn === 0,
    `${onConsent} on the step, ${onSignIn} on Sign in`,
  );
  await signIn(page, 'tester@example.com');
  await agreeToConsent(page);
  await page.waitForFunction(() => window.__locationAsks > 0, undefined, { timeout: 15000 });
  check('  and once agreed, the map finds the phone by itself', true);
}

// ----------------- agreed on another phone: no consent step, a recording waiting goes
{
  const { page, fake } = await phone();
  const id = 'aaaaaaaa-0000-4000-8000-000000000011';
  await seed(page, [savedRide(id, T0, { name: 'Waiting' })]);
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
  await waitForStatus(page, 'Waiting', UPLOADED);
  check(
    'agreed on another phone, a recording waiting here goes with no consent step, under the terms it was made with (3)',
    (await page.getByRole('heading', { name: 'Before you record' }).count()) === 0 &&
      fake.rows.size === 1 &&
      [...fake.rows.values()][0].recording.consent_version === 3,
  );
  const other = 'cccccccc-0000-4000-8000-000000000002';
  fake.users.set(other, {
    email: 'second@example.com',
    password: 'hunter2hunter2',
    isAccount: true,
    profile: { name: 'Second', phone: '+639181234567' },
  });
  await page.evaluate(
    ([key, signedIn]) => localStorage.setItem(key, JSON.stringify(signedIn)),
    ['para.contributor-auth', session(other, { email: 'second@example.com', isAccount: true })],
  );
  // Back on Ready: a reload on #history would land on History instead.
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor({ timeout: 30000 });
  check(
    '  a second account that agreed, on the same phone, opens on Start too, with no consent step',
    (await page.getByRole('heading', { name: 'Before you record' }).count()) === 0,
  );
}

// ---------- a phone from before: its recordings go under their own terms
{
  const { page, fake } = await phone();
  const earlier = 'aaaaaaaa-0000-4000-8000-000000000012';
  const stamped = 'aaaaaaaa-0000-4000-8000-000000000013';
  const underTwo = 'aaaaaaaa-0000-4000-8000-000000000019';
  // The first consent screen's agreement, as a phone from before kept it: the page no longer reads it.
  await page.evaluate(() => localStorage.setItem('para.contribute.consent', 'yes'));
  await seed(page, [
    savedRide(earlier, T0, { name: 'Under one', isEarlier: true }),
    savedRide(stamped, T0 + 600_000, { name: 'Stamped' }),
    savedRide(underTwo, T0 + 900_000, { name: 'Under two', consentVersion: 2 }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.earlier(page).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const versions = Object.fromEntries(
    [...fake.rows.entries()].map(([id, row]) => [id, row.recording.consent_version]),
  );
  check(
    'once agreed, the recordings made under text 2 or 3 go, stamped 2 and 3; the one under text 1 is asked about',
    (await page.getByRole('heading', { name: 'Before you record' }).count()) === 0 &&
      fake.rows.size === 2 &&
      versions[stamped] === 3 &&
      versions[underTwo] === 2 &&
      (await storedUpload(page, earlier)) === 'none' &&
      (await page.getByRole('button', { name: 'Start Tracking' }).count()) === 0,
    JSON.stringify(versions),
  );
}

// ------------- earlier recordings asked about: Account and Logout still there
{
  const { page, fake } = await phone();
  await seed(page, [
    savedRide('aaaaaaaa-0000-4000-8000-000000000020', T0, { name: 'Unasked', isEarlier: true }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.earlier(page).waitFor();
  await page
    .getByRole('navigation', { name: 'Screens' })
    .getByRole('button', { name: 'Account' })
    .click();
  await page.getByRole('heading', { level: 1, name: 'Account' }).waitFor();
  await page.getByRole('button', { name: 'Logout' }).click();
  await page
    .getByRole('alertdialog', { name: 'Are you sure you want to logout?' })
    .getByRole('button', { name: 'Logout' })
    .click();
  await page
    .getByRole('heading', { name: 'Welcome Contributor', level: 1 })
    .waitFor({ timeout: 15000 });
  check(
    'with the earlier-recordings question open, the Account tab reaches Account and Logout works',
    fake.saveRequests === 0,
    `${fake.saveRequests} sends`,
  );
}

// ------------------------ earlier recordings: asked about, Keep on phone
{
  const a = 'aaaaaaaa-0000-4000-8000-000000000014';
  const b = 'aaaaaaaa-0000-4000-8000-000000000015';
  const { page, fake } = await phone();
  await seed(page, [
    savedRide(a, T0, { name: 'Earlier one', isEarlier: true }),
    savedRide(b, T0 + 600_000, { name: 'Earlier two', isEarlier: true }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.earlier(page).waitFor();
  await page.waitForTimeout(1500);
  await shot(page, 'earlier-question');
  check(
    'earlier recordings are asked about once, by number, and nothing is sent meanwhile',
    (await page.getByRole('heading', { name: 'Send your 2 earlier recordings too?' }).count()) ===
      1 &&
      (await page.getByRole('button', { name: 'Send', exact: true }).count()) === 1 &&
      (await page.getByRole('button', { name: 'Keep on phone' }).count()) === 1 &&
      fake.saveRequests === 0,
  );
  await page.getByRole('button', { name: 'Keep on phone' }).click();
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
  await openHistory(page);
  await page.waitForTimeout(1500);
  check(
    '  Keep on phone sends nothing, and History says it is only on this phone',
    fake.saveRequests === 0 &&
      (await storedUpload(page, a)) === 'none' &&
      (await statusOf(page, 'Earlier one')) === 'Only on this phone',
  );
  // Back on Ready: a reload on #history would land on History instead.
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
  await page.waitForTimeout(1000);
  check(
    '  after a reload it is not asked again and still not sent',
    (await SCREENS.earlier(page).count()) === 0 && fake.saveRequests === 0,
  );
  await openHistory(page);
  await openRide(page, 'Earlier one');
  await raiseSheet(page);
  await page.getByRole('button', { name: /^Tap to upload, / }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await waitForStatus(page, 'Earlier one', UPLOADED);
  const sent = [...fake.rows.keys()];
  const earlierTwo = await statusOf(page, 'Earlier two');
  const isSentAlone = sent.length === 1 && sent[0] === a && earlierTwo === 'Only on this phone';
  if (!isSentAlone) await page.screenshot({ path: 'upload-test-send-from-history.png' });
  check(
    "  it can still be sent from History, one at a time, from its ride's sheet",
    isSentAlone,
    JSON.stringify({ sent, earlierTwo }),
  );
}

// ------------------------------- earlier recordings: Send goes through
{
  const a = 'aaaaaaaa-0000-4000-8000-000000000016';
  const b = 'aaaaaaaa-0000-4000-8000-000000000017';
  const { page, fake } = await phone();
  await seed(page, [
    savedRide(a, T0, { name: 'Sent one', isEarlier: true }),
    savedRide(b, T0 + 600_000, { name: 'Sent two', isEarlier: true }),
  ]);
  await page.reload({ waitUntil: 'load' });
  await SCREENS.earlier(page).waitFor();
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
  await waitForStatus(page, 'Sent two', UPLOADED);
  await waitForStatus(page, 'Sent one', UPLOADED);
  check(
    'Send uploads the earlier recordings, each under the terms an account stood for by itself (4)',
    fake.rows.size === 2 && [...fake.rows.values()].every((r) => r.recording.consent_version === 4),
  );
  await page.evaluate(() => {
    location.hash = '';
  });
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
  check('  and it is not asked again', (await SCREENS.earlier(page).count()) === 0);
}

// ------------------- the ride and the fare go up as the database names them; a bad fare never does
{
  const { page, fake, errors } = await phone();
  for (const [kind, label, vehicle, fareText, farePhp] of [
    ['E-Jeep', 'E-Jeep', 'e_jeep', '13.50', 13.5],
    ['UV Express', 'UV Express', 'uv_express', '', null],
    ['Others', 'Others', 'other', '2500', null],
  ]) {
    const before = fake.rows.size;
    await page.getByRole('button', { name: 'Start Tracking' }).click();
    for (let s = 0; s < 20; s += 1) {
      await page.evaluate(
        ([t, lat]) => window.__fix(121.05, lat, t),
        [T0 + 3_600_000 * (before + 1) + s * 1000, 14.7 + (s * 8) / 111_320],
      );
    }
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByLabel('Start point name').fill(`On a ${kind}`);
    await page.getByRole('button', { name: 'What did you ride?' }).click();
    await page.getByRole('radio', { name: label }).click();
    if (fareText) await page.getByLabel('Fare').fill(fareText);
    await page.getByRole('button', { name: 'Save recording' }).click();
    if (fareText === '2500') {
      // A fare out of range is not saved: the form stays, says what it takes, and the field is
      // put right (here, emptied) before the ride goes.
      await page.getByText('Enter an amount from ₱0 to ₱2,000').waitFor();
      check(
        '  a fare over ₱2,000 keeps the form open with the field in error, focus on it, nothing sent',
        (await page.getByRole('heading', { name: 'Save Recording' }).count()) === 1 &&
          (await page.evaluate(() => document.activeElement?.getAttribute('inputmode'))) ===
            'decimal' &&
          fake.rows.size === before,
      );
      await page.getByLabel('Fare').fill('');
      await page.getByRole('button', { name: 'Save recording' }).click();
    }
    await page.getByTestId('toast').filter({ hasText: 'Route recorded' }).waitFor();
    const isUploaded = await isReceived(fake, `On a ${kind}`);
    const stored = [...fake.rows.values()].find(
      (row) => row.recording.start_name === `On a ${kind}`,
    );
    check(
      `a ride on ${label} is picked in the sheet and uploads as '${vehicle}', its fare as ${farePhp}`,
      isUploaded &&
        stored?.recording.vehicle === vehicle &&
        (stored?.recording.fare_php ?? null) === farePhp,
      JSON.stringify([stored?.recording.vehicle, stored?.recording.fare_php]),
    );
  }
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

await browser.close();
tally();
