// Upload → view in the studio, end to end, on the isolated preview: the real
// SQL behind real PostgREST (scripts/preview/README.md, "Contributions"), never
// Supabase. Two phones upload; row security keeps each to its own and anon to
// nothing; an editor signs in to the studio's Contributors map and finds every
// upload there, in the list and on the map alike, and opens one to its trail.
//
//   PARA_PREVIEW=http://127.0.0.1:4280 node tests/e2e/contributions-preview-test.mjs
//
// PARA_SHOTS=dir keeps screenshots of each step at 393×852 and 1280×800.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

import { bareStyle, harness } from './lib/harness.mjs';
import { openHistoryThroughAccount } from './lib/open-history.mjs';

const { check, tally } = harness();
const BASE = (process.env.PARA_PREVIEW ?? 'http://127.0.0.1:4280').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) {
  console.log('Refused: PARA_PREVIEW must be the loopback preview');
  process.exit(1);
}
const SHOTS = process.env.PARA_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);
/** This run's tag, so names are this run's whatever the disposable database already holds. */
const RUN = Date.now().toString(36).slice(-4);
const STUDIO_KEY = 'sb-127-auth-token';
/** The editor the preview database seeds (scripts/preview/contributions-db.sh). */
const EDITOR_EMAIL = 'preview@para.test';
const PHONE_KEY = 'para.contributor-auth';

const GPS = () => {
  const watchers = new Map();
  let nextId = 0;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: (ok) => {
        watchers.set(++nextId, ok);
        return nextId;
      },
      clearWatch: (id) => watchers.delete(id),
      getCurrentPosition: () => {},
    },
  });
  // The page's own clock, held by the suite: a fix and a tap then agree on when they happened.
  let now = Date.now();
  Date.now = () => now;
  window.__advance = (ms) => (now += ms);
  window.__fix = (lng, lat, t) =>
    watchers.forEach((ok) =>
      ok({
        timestamp: t,
        coords: { longitude: lng, latitude: lat, accuracy: 5, heading: null, speed: null },
      }),
    );
};

const browser = await chromium.launch();
const errors = [];
const outside = [];

async function newPage(context) {
  const page = await context.newPage();
  await bareStyle(page);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/supabase\.co$/.test(url.hostname)) outside.push(r.url());
  });
  return page;
}

let phones = 0;

/**
 * A contributor account with its name and number stored, made through the stand-in's sign-up and
 * set_profile as the page's Create an account would (account-test drives those screens).
 */
async function account() {
  phones += 1;
  const signedUp = await fetch(`${BASE}/api/auth/v1/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `phone${phones}-${RUN}@para.test`, password: 'preview-only' }),
  });
  const session = await signedUp.json();
  const profile = await fetch(`${BASE}/api/rest/v1/rpc/set_profile`, {
    method: 'POST',
    headers: {
      apikey: 'x',
      authorization: `Bearer ${session.access_token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ name: `Phone ${phones}`, phone: `+63917000000${phones}` }),
  });
  if (!signedUp.ok || !profile.ok)
    throw new Error('The preview could not make a contributor account');
  return session;
}

/** A phone on the contributor page, signed in to its own account. */
async function phone() {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await newPage(context);
  await page.addInitScript(GPS);
  await page.addInitScript(
    ([key, session]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, session);
    },
    [PHONE_KEY, JSON.stringify(await account())],
  );
  await page.goto(`${BASE}/contribute/`, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor({ timeout: 30000 });
  return { context, page };
}

/** The History screen, opened through Account's Your recordings unless it is already showing. */
async function openHistory(page) {
  const heading = page.getByRole('heading', { level: 1, name: 'History' });
  const accountTab = page
    .getByRole('navigation', { name: 'Screens' })
    .getByRole('button', { name: 'Account' });
  // A reload on #history lands on the screen itself; otherwise Account opens it.
  await heading.or(accountTab).first().waitFor({ timeout: 10000 });
  if (await heading.isVisible()) return;
  await openHistoryThroughAccount(page);
}

/** Records `seconds` of a ride north from `lat`, a fix a second, and saves it with a start name. */
async function recordAndSave(page, name, lat, seconds = 40) {
  await page.getByRole('button', { name: 'Start Tracking' }).click();
  // A recording starts on Lakad (walk); hintos count while riding.
  await page.getByRole('button', { name: 'Switch to Sakay' }).click();
  for (let s = 0; s < seconds; s += 1) {
    const standing = s >= 15 && s < 25;
    const north = (standing ? 15 : s < 15 ? s : s - 10) * 8;
    await page.evaluate(
      (y) => window.__fix(121.05, y, window.__advance(1000)),
      lat + north / 111_320,
    );
  }
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByLabel('Start point name').fill(`${name} ${RUN}`);
  await page.getByLabel('End point name').fill('Cubao');
  await page.getByRole('button', { name: 'Save recording' }).click();
  await page.getByTestId('toast').filter({ hasText: 'Route recorded' }).waitFor();
  // Back on Record: the upload is read from the database itself, as this phone may read it.
  const startName = encodeURIComponent(`${name} ${RUN}`);
  for (let tries = 0; tries < 100; tries += 1) {
    const own = await phoneRead(page, `contribution?select=id&start_name=eq.${startName}`);
    if (own.status === 200 && own.body.length > 0) return own.body.length;
    await page.waitForTimeout(200);
  }
  return 0;
}

/** A REST read with this page's phone session, as the phone itself could make it. */
const phoneRead = (page, table) =>
  page.evaluate(
    async ([key, path]) => {
      const token = JSON.parse(localStorage.getItem(key) ?? 'null')?.access_token;
      const r = await fetch(`/api/rest/v1/${path}`, {
        headers: { apikey: 'x', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      });
      return { status: r.status, body: await r.json() };
    },
    [PHONE_KEY, table],
  );

// ------------------------------------------------------------ two phones
const a = await phone();
check(
  'phone A: a ride recorded and saved is uploaded',
  (await recordAndSave(a.page, 'Fairview A', 14.7)) === 1,
);
await shot(a.page, '1-phone-uploaded');
check(
  'phone A: a second ride is uploaded too',
  (await recordAndSave(a.page, 'Lagro A', 14.72)) === 1,
);
await openHistory(a.page);
await a.page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
await shot(a.page, '2-phone-list');

const b = await phone();
check('phone B: its ride is uploaded', (await recordAndSave(b.page, 'Novaliches B', 14.74)) === 1);

const aOwn = await phoneRead(a.page, 'contribution?select=id,start_name');
const bOwn = await phoneRead(b.page, 'contribution?select=id,start_name');
check(
  'row security: each phone reads only its own uploads',
  aOwn.body.length === 2 &&
    aOwn.body.every((r) => r.start_name.includes(' A ')) &&
    bOwn.body.length === 1 &&
    bOwn.body[0].start_name === `Novaliches B ${RUN}`,
  `A ${aOwn.body.length}, B ${bOwn.body.length}`,
);
const bPoints = await phoneRead(b.page, 'point_batch?select=seq');
check(
  '  a phone reads no points back, not even its own',
  bPoints.status === 200 && bPoints.body.length === 0,
);
const anon = await a.page.evaluate(
  async () => (await fetch('/api/rest/v1/contribution', { headers: { apikey: 'x' } })).status,
);
check('  the publishable key alone reads nothing', anon === 401, String(anon));
const bDeletesA = await b.page.evaluate(
  async ([key, id]) => {
    const token = JSON.parse(localStorage.getItem(key)).access_token;
    const r = await fetch(`/api/rest/v1/contribution?id=eq.${id}`, {
      method: 'DELETE',
      headers: { apikey: 'x', authorization: `Bearer ${token}`, prefer: 'return=representation' },
    });
    return (await r.json()).length;
  },
  [PHONE_KEY, aOwn.body[0].id],
);
check("  phone B cannot delete phone A's upload", bDeletesA === 0);

// ------------------------------------------------- the studio, as an editor
const studioContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const studio = await newPage(studioContext);
await studio.goto(`${BASE}/studio/?map=contributors`, { waitUntil: 'load' });
await studio.getByText('Studio sign in').waitFor({ timeout: 30000 });
check(
  'a signed-out visitor meets the studio sign-in, and no upload is read',
  (await studio.getByRole('list', { name: 'Recordings' }).count()) === 0,
);
await shot(studio, '3-studio-signed-out');
await studio.getByRole('textbox', { name: 'Email', exact: true }).fill(EDITOR_EMAIL);
await studio.getByLabel('Password', { exact: true }).fill('preview');
await studio.locator('button[type="submit"]').click();
await studio.getByRole('list', { name: 'Recordings' }).waitFor({ timeout: 20000 });
const rows = await studio
  .getByRole('list', { name: 'Recordings' })
  .getByRole('listitem')
  .allInnerTexts();
const ours = rows.filter((r) => r.includes(` ${RUN} `));
check(
  "signed in, the editor sees every phone's uploads, newest first",
  ours.length === 3 &&
    ours[0].startsWith(`Novaliches B ${RUN}`) &&
    ours.some((r) => r.startsWith(`Fairview A ${RUN}`)),
  ours.map((r) => r.replaceAll('\n', ' ')).join(' | '),
);
check(
  '  minutes and distance read as recorded',
  /0\.2 km · 1 min/.test(ours[0]),
  ours[0]?.replaceAll('\n', ' '),
);
await studio.waitForFunction(() => !!window.__map?.getSource('studio-contributions'), null, {
  timeout: 20000,
});
const mapIds = await studio.evaluate(() =>
  window.__map
    .getSource('studio-contributions')
    .serialize()
    .data.features.map((f) => f.properties.id),
);
const runIds = (await phoneRead(a.page, 'contribution?select=id')).body
  .concat((await phoneRead(b.page, 'contribution?select=id')).body)
  .map((r) => r.id);
check(
  "  the map draws the same uploads the list shows: as many, once each, this run's among them",
  mapIds.length === rows.length &&
    new Set(mapIds).size === mapIds.length &&
    runIds.every((id) => mapIds.includes(id)),
  `${mapIds.length} on the map, ${rows.length} in the list`,
);
check(
  '  the phone code is six characters, never the whole identity',
  rows.every((r) => /Phone [0-9a-f]{6}$/.test(r.trim())),
);
await shot(studio, '4-studio-list');

await studio.getByRole('button', { name: new RegExp(`^Fairview A ${RUN}`) }).click();
const way = studio.getByRole('list', { name: 'Along the way' });
await way.waitFor({ timeout: 20000 });
const details = await studio
  .getByRole('region', { name: new RegExp(`^Fairview A ${RUN}`) })
  .innerText();
check(
  'opening a recording shows what the phone saved: places, totals, points',
  details.includes(`Fairview A ${RUN}`) &&
    details.includes('Cubao') &&
    details.includes('Stops flagged') &&
    /Phone [0-9a-f]{6} · 40 points/.test(details),
  details.replaceAll('\n', ' '),
);
check(
  '  and its hinto, in its place between its start and its end',
  (await way.getByText(/^Hinto, /).count()) === 1 &&
    (await way.getByRole('listitem').count()) === 3,
  (await way.innerText()).replaceAll('\n', ' '),
);
const openedOnMap = await studio.evaluate(() => {
  const of = (source) => window.__map.getSource(source).serialize().data.features;
  return {
    parts: of('studio-contribution-opened').map((f) => f.properties.mode),
    pins: of('studio-contribution-pins').map((f) => f.properties.kind),
  };
});
check(
  '  the map holds the trail, the hinto and the two ends',
  openedOnMap.parts.includes('ride') &&
    ['start', 'hinto', 'end'].every((kind) => openedOnMap.pins.includes(kind)),
  JSON.stringify(openedOnMap),
);
await shot(studio, '5-studio-opened');
await studio.getByRole('button', { name: 'Back to the recordings' }).click();
check(
  '  the arrow goes back to the list',
  (await studio.getByRole('list', { name: 'Recordings' }).count()) === 1,
);

// ------------------------------------------------ an editor hides an upload
const menu = async (item) => {
  await studio.getByRole('button', { name: 'More', exact: true }).click();
  await studio.getByRole('menuitem', { name: item }).click();
};
const hiddenSwitch = studio.getByRole('switch', { name: 'Hidden' });
const fairview = new RegExp(`^Fairview A ${RUN}`);
const listed = async () =>
  studio.getByRole('list', { name: 'Recordings' }).getByRole('listitem').allInnerTexts();
await studio.getByRole('button', { name: fairview }).click();
await menu('Hide');
await studio.getByLabel('Why hide it? (optional)').fill('Test ride, not a route');
await shot(studio, '6a-studio-hide-note');
await studio.getByRole('button', { name: 'Hide recording' }).click();
await studio
  .getByText('Recording hidden. Turn on Hidden to see it again.')
  .waitFor({ timeout: 15000 });
await studio.getByRole('list', { name: 'Recordings' }).waitFor();
check(
  'Hide takes the upload out of the default list, and says how to get it back',
  !(await listed()).some((r) => fairview.test(r)),
);
await hiddenSwitch.click();
await studio.getByRole('button', { name: fairview }).waitFor({ timeout: 15000 });
check(
  '  Hidden lists it again, and says it is hidden',
  (await listed()).some((r) => fairview.test(r) && / · hidden/.test(r)),
);
await studio.getByRole('button', { name: fairview }).click();
await studio.getByText(/Hidden .*: Test ride, not a route/).waitFor();
await shot(studio, '6b-studio-hidden-opened');
check(
  '  a phone still reads its hidden upload as there: hidden is not deleted',
  (await phoneRead(a.page, 'contribution?select=start_name')).body.some(
    (r) => r.start_name === `Fairview A ${RUN}`,
  ),
);
await menu('Show again');
await studio.getByText('Recording shown again.').waitFor({ timeout: 15000 });
await studio.getByRole('button', { name: 'Back to the recordings' }).click();
await hiddenSwitch.click();
await studio.getByRole('button', { name: fairview }).waitFor({ timeout: 15000 });
check(
  '  Show again puts it back in the default list',
  (await listed()).some((r) => fairview.test(r)),
);

// ---------------------------------------------- an editor deletes an upload
const lagro = new RegExp(`^Lagro A ${RUN}`);
const lagroId = (await phoneRead(a.page, 'contribution?select=id,start_name')).body.find((r) =>
  r.start_name.startsWith('Lagro A'),
).id;
await studio.getByRole('button', { name: lagro }).click();
await menu('Delete from Para');
const question = studio.getByRole('dialog', { name: 'Delete this recording from Para?' });
check(
  'Delete asks first: it goes for every editor, and the phone keeps its copy; focus on Keep it',
  (await question.innerText()).includes('The contributor’s phone keeps its own copy.') &&
    (await studio.evaluate(() => document.activeElement?.textContent)) === 'Keep it',
);
await shot(studio, '6-studio-delete-question');
await studio.getByRole('button', { name: 'Keep it' }).click();
check(
  '  Keep it deletes nothing',
  (await phoneRead(a.page, 'contribution?select=id')).body.some((r) => r.id === lagroId),
);
await menu('Delete from Para');
await question.getByRole('button', { name: 'Delete recording' }).click();
await studio.getByText('Recording deleted from Para.').waitFor({ timeout: 15000 });
await studio.getByRole('list', { name: 'Recordings' }).waitFor();
await studio.waitForFunction(
  (id) =>
    !window.__map
      .getSource('studio-contributions')
      .serialize()
      .data.features.some((f) => f.properties.id === id),
  lagroId,
);
const afterRows = await studio
  .getByRole('list', { name: 'Recordings' })
  .getByRole('listitem')
  .allInnerTexts();
check(
  '  deleted: gone from the list and the map together, and from the database',
  !afterRows.some((r) => lagro.test(r)) &&
    !(await phoneRead(a.page, 'contribution?select=id')).body.some((r) => r.id === lagroId),
);
await shot(studio, '7-studio-deleted');
await a.page.reload({ waitUntil: 'load' });
await openHistory(a.page);
await a.page
  .getByRole('listitem')
  .filter({ hasText: `Lagro A ${RUN}` })
  .getByText('Removed by an editor')
  .waitFor({ timeout: 20000 });
const lagroRow = a.page.getByRole('listitem').filter({ hasText: `Lagro A ${RUN}` });
await lagroRow.locator('[data-ride-card]').click();
await a.page.getByTestId('dock-handle').click();
check(
  "  the phone, reopened, says an editor removed it, keeps its copy, and its ride's sheet offers Tap to upload and Delete this record",
  (await a.page.getByRole('button', { name: /^Tap to upload, / }).count()) === 1 &&
    (await a.page.getByRole('button', { name: 'Delete this record' }).isEnabled()),
);
await shot(a.page, '8-phone-removed-by-editor');

// The editor's session and the phone's, in one browser.
const shared = await phone();
await recordAndSave(shared.page, 'Same browser', 14.76);
const phoneSession = await shared.page.evaluate((k) => localStorage.getItem(k), PHONE_KEY);
const sharedStudio = await newPage(shared.context);
await sharedStudio.goto(`${BASE}/studio/?map=contributors`, { waitUntil: 'load' });
await sharedStudio.getByRole('textbox', { name: 'Email', exact: true }).fill(EDITOR_EMAIL);
await sharedStudio.getByLabel('Password', { exact: true }).fill('preview');
await sharedStudio.locator('button[type="submit"]').click();
await sharedStudio.getByRole('list', { name: 'Recordings' }).waitFor({ timeout: 20000 });
check(
  "in one browser, the editor's sign-in leaves the phone's session as it was, and the phone's never became the studio's",
  (await sharedStudio.evaluate((k) => localStorage.getItem(k), PHONE_KEY)) === phoneSession &&
    JSON.parse(await sharedStudio.evaluate((k) => localStorage.getItem(k), STUDIO_KEY)).user
      .email === EDITOR_EMAIL,
);

check(
  'nothing asked a real Supabase project',
  outside.length === 0,
  outside.slice(0, 3).join(', '),
);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
tally();
