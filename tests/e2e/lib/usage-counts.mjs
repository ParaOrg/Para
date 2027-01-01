// The public map's usage counts on the production build (src/app/public-map/usage-counts/): a visit
// that opens a trip and leaves sends one note with the spec's fields and nothing else, and one
// turned off, or on a browser that asks sites not to track, sends none. Counts are off on a local
// host, so each page is opened at a Preview's address, answered from the local preview server.
import { until } from './harness.mjs';
import { IS_LIVE, basemapAnswer } from './stand-ins.mjs';
import { OPENFREEMAP_HOST } from '../own-tiles-stand-in.mjs';

const ORIGIN = 'https://usage-counts-para.para-ph-info.workers.dev';
const KEY = 'para.usage-counts';

/** A phone's visit at a Preview's address; `notes()` is every body it handed to sendBeacon. */
async function visit(
  browser,
  { phone, base, basemapHost, isRefused = false, isSenderLost = false },
) {
  const context = await browser.newContext({ ...phone, serviceWorkers: 'block' });
  await context.route(`${ORIGIN}/**`, async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(ORIGIN, base) });
    await route.fulfill({ response });
  });
  // A stand-in for the basemap is on this machine, which a browser lets no page at a public address
  // ask: answered here instead.
  await context.route(`${basemapHost}/**`, async (route) => {
    if (basemapHost !== OPENFREEMAP_HOST) await route.fulfill({ response: await route.fetch() });
    else if (IS_LIVE) await route.continue();
    else await route.fulfill(basemapAnswer(route.request().url()));
  });
  if (isSenderLost) await context.route(/usage-count-sender/, (route) => route.abort());
  await context.addInitScript((isAsked) => {
    window.__notes = [];
    navigator.sendBeacon = (to, body) => window.__notes.push([to, body]) > 0;
    if (isAsked) Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
  }, isRefused);
  const page = await context.newPage();
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });
  return {
    context,
    page,
    /** The page hidden, as another app opened over it hides it. */
    leave: () =>
      page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }),
    notes: () => page.evaluate(() => window.__notes),
    stored: () => page.evaluate((key) => localStorage.getItem(key), KEY),
  };
}

/** Whether the page has asked for a chunk, by its name. */
const hasAsked = (page, chunk) =>
  page.evaluate(
    (name) => performance.getEntriesByType('resource').some((r) => r.name.includes(name)),
    chunk,
  );
const hasSender = (page) => hasAsked(page, 'usage-count-sender');

/** The map's credits' sheet, and the switch in it. */
async function openSwitch(page) {
  await page.getByRole('button', { name: 'Map design' }).click();
  await page.getByRole('button', { name: 'Map data sources' }).click();
  const control = page
    .getByRole('dialog', { name: 'Map Data Source' })
    .getByRole('switch', { name: 'Share anonymous usage counts' });
  await control.waitFor();
  return control;
}

/** `openSomeTrip` opens a trip on a page whose map has loaded (`mapLoad`): the suite's own. */
export async function checkUsageCounts(check, browser, { mapLoad, openSomeTrip, ...options }) {
  const counted = await visit(browser, options);
  const { page } = counted;
  await mapLoad(page);
  const isReady = await until(() => hasSender(page), Boolean, 15_000);
  const trip = await openSomeTrip(page);
  // Past the 2 seconds that make it a trip looked up.
  await page.waitForTimeout(2500);
  await counted.leave();
  const notes = await counted.notes();
  const [to, body] = notes[0] ?? [];
  const { day, version, mapLoad: size, ...note } = JSON.parse(body ?? '{}');
  const today = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
  const expected = {
    schema: 1,
    source: 'website',
    opens: 1,
    trips: 1,
    tripsShort: 0,
    searches: 0,
    searchesNone: 0,
    nearEmpty: 0,
  };
  check(
    "a visit that opens a trip and leaves sends one usage note: the spec's fields and nothing else",
    isReady &&
      trip !== null &&
      notes.length === 1 &&
      to === '/api/counts' &&
      JSON.stringify(note) === JSON.stringify(expected) &&
      day === today &&
      /^[0-9a-f]{10}$/.test(version) &&
      ['2', '4', '8', '15', '30'].includes(size),
    JSON.stringify(notes),
  );
  check('  and keeps nothing on the phone', (await counted.stored()) === null);
  await counted.context.close();

  const off = await visit(browser, options);
  await mapLoad(off.page);
  const control = await openSwitch(off.page);
  // At rest, on a phone with the tabs under the map: the sheet is as tall as the map at most.
  const sheet = off.page.getByRole('dialog', { name: 'Map Data Source' });
  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}),
  );
  const closeBox = await sheet.getByRole('button', { name: 'Close' }).boundingBox();
  check(
    "the credits' sheet, the switch in it, keeps its title and ✕ on the screen",
    !!closeBox && closeBox.y >= 0,
    JSON.stringify(closeBox),
  );
  const startsOn = (await control.getAttribute('aria-checked')) === 'true';
  await off.page.getByText('How often Para is used').click();
  const isTurned = (await control.getAttribute('aria-checked')) === 'false';
  await off.leave();
  check(
    'the switch starts on; a tap on its words turns it off, and the visit sends nothing',
    startsOn && isTurned && (await off.notes()).length === 0 && (await off.stored()) === 'off',
    JSON.stringify({ startsOn, isTurned, notes: await off.notes(), stored: await off.stored() }),
  );
  await off.context.close();

  const lost = await visit(browser, { ...options, isSenderLost: true });
  await mapLoad(lost.page);
  const isAsked = await until(() => hasSender(lost.page), Boolean, 15_000);
  // The reporter's own sender in too, which would send what it heard as the page is left.
  await until(() => hasAsked(lost.page, 'error-report-sender'), Boolean, 15_000);
  await lost.page.waitForTimeout(500);
  await lost.leave();
  check(
    'a sender that cannot be fetched sends no note, and no error report either',
    isAsked && (await lost.notes()).length === 0,
    JSON.stringify({ isAsked, sent: await lost.notes() }),
  );
  await lost.context.close();

  const refused = await visit(browser, { ...options, isRefused: true });
  await mapLoad(refused.page);
  const faded = await openSwitch(refused.page);
  const isOffForGood =
    (await faded.isDisabled()) && (await faded.getAttribute('aria-checked')) === 'false';
  await refused.leave();
  check(
    'where the browser asks sites not to track, the switch is off and fixed, and nothing is sent',
    isOffForGood && !(await hasSender(refused.page)) && (await refused.notes()).length === 0,
    JSON.stringify({ isOffForGood, notes: await refused.notes() }),
  );
  await refused.context.close();
}
