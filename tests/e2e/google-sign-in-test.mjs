// Continue with Google on the contributor page, driven by a phone, against the in-memory stand-in
// for Supabase and Google (lib/fake-contributions.mjs); nothing reaches a real project or Google.
// An anonymous phone joins Google to its own user, so its uploads stay its own under the same id;
// a Google account that is already another account's is refused, and the next tap signs in to that
// account, claiming the uploads; with joining off in the project the phone signs in with a claim at
// once; a phone with no user signs in, to the account that has the Google account's email. A new
// account comes back to the profile step. The address keeps no code, and a cancel says so.
//
//   cp .env.production .env.local
//   echo VITE_CONTRIBUTIONS=1 >> .env.local && echo VITE_GOOGLE_SIGN_IN=1 >> .env.local
//   npm run dev                          (in another terminal)
//   node tests/e2e/google-sign-in-test.mjs
import { chromium } from 'playwright';

import { agreeToConsent } from './lib/consent-step.mjs';
import { fakeContributions, session } from './lib/fake-contributions.mjs';
import { fakeTurnstile } from './lib/fake-turnstile.mjs';
import { BASE, bareStyle, harness, nodeFetch } from './lib/harness.mjs';

const { check, tally } = harness();
const AUTH_KEY = 'para.contributor-auth';
const CLAIM_KEY = 'para.contributor-claim';
const ACCOUNT_ID = 'cccccccc-0000-4000-8000-000000000001';
const ANON_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const ACCOUNT = { email: 'juan@example.com', password: 'hunter2hunter2' };
const GOOGLE = 'Continue with Google';

const browser = await chromium.launch();

/** A database with Juan's account, made on another phone with a password. */
const database = () =>
  new Map([
    [
      ACCOUNT_ID,
      { ...ACCOUNT, isAccount: true, profile: { name: 'Juan', phone: '+639171234567' } },
    ],
  ]);

/**
 * A phone on Sign in: with its own anonymous user and `uploaded` contributions it sent as that
 * user, or, without `isAnonymous`, no user at all.
 */
async function phone({ isAnonymous = true, uploaded = [] } = {}) {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await nodeFetch(page);
  await bareStyle(page);
  const fake = await fakeContributions(page);
  fake.users = database();
  await fakeTurnstile(page);
  if (isAnonymous) {
    fake.users.set(ANON_ID, { email: null, password: null, isAccount: false, profile: null });
    await page.addInitScript(
      ([key, anonymous]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(anonymous));
      },
      [AUTH_KEY, session(ANON_ID)],
    );
  }
  uploaded.forEach((id) => fake.rows.set(id, { by: ANON_ID, recording: { id } }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${BASE}/contribute/`, { waitUntil: 'load' });
  await welcome(page).waitFor({ timeout: 30000 });
  return { page, fake, errors };
}

const welcome = (page) => page.getByRole('heading', { name: 'Welcome Contributor', level: 1 });
const google = (page) => page.getByRole('button', { name: GOOGLE, exact: true });
const start = (page) => page.getByRole('button', { name: 'Start Tracking' });
const field = (page, name) => page.getByLabel(name, { exact: true });
const owners = (fake) => [...fake.rows.values()].map((row) => row.by);
const claimOf = (page) => page.evaluate((key) => localStorage.getItem(key), CLAIM_KEY);

/** Taps Continue with Google and waits for the page to come back to /contribute/. */
async function tripToGoogle(page) {
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/contribute/' && url.search.length > 0, {
      timeout: 15000,
    }),
    google(page).click(),
  ]);
  await page.waitForLoadState('load');
}

/** The profile step a new account comes back to, name and number, then the consent step, then Start. */
async function finishProfile(page) {
  await field(page, 'Full name').waitFor({ timeout: 15000 });
  await field(page, 'Full name').fill('Maria Santos');
  await field(page, 'Phone Number').fill('917 765 4321');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await agreeToConsent(page);
}

const probe = await phone({ isAnonymous: false });
if ((await google(probe.page).count()) === 0) {
  console.log(
    'SKIP  every check: this build does not offer Continue with Google (VITE_GOOGLE_SIGN_IN)',
  );
  await browser.close();
  process.exit(0);
}

// ------------------------- an anonymous phone with uploads joins Google to its own user
{
  const { page, fake, errors } = await phone({ uploaded: ['up-1', 'up-2'] });
  await tripToGoogle(page);
  await field(page, 'Full name').waitFor({ timeout: 15000 });
  check(
    "an anonymous phone's Google joins its own user, and the page comes back for name and number",
    fake.googleTrips.join() === 'link' && fake.users.get(ANON_ID)?.isAccount === true,
    fake.googleTrips.join(),
  );
  check(
    '  the address keeps no code',
    new URL(page.url()).search === '' && !page.url().includes('code='),
    page.url(),
  );
  await finishProfile(page);
  check(
    "  the uploads were the account's all along: same id, no claim asked",
    owners(fake).every((by) => by === ANON_ID) && !fake.claims.includes('begin_claim'),
    `${owners(fake).join()} ${fake.claims.join()}`,
  );
  check('  no request the stand-in does not know', fake.unknown.length === 0, fake.unknown.join());
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// --------------- a Google account already Juan's: refused, then the next tap signs in to it
{
  const { page, fake, errors } = await phone({ uploaded: ['up-1'] });
  fake.googleUsers.set(fake.google.sub, ACCOUNT_ID);
  await tripToGoogle(page);
  await page.getByRole('alert').waitFor({ timeout: 15000 });
  const said = await page.getByRole('alert').textContent();
  check(
    'joining a Google account that is already an account says so, and the phone stays anonymous',
    /has a Para account/.test(said ?? '') && fake.users.get(ANON_ID)?.isAccount === false,
    said ?? '',
  );
  await tripToGoogle(page);
  await start(page).waitFor({ timeout: 15000 });
  check(
    '  the next tap signs in to that account, asking begin_claim before it leaves',
    fake.googleTrips.join() === 'link,sign-in' && fake.claims.join() === 'begin_claim,finish_claim',
    `${fake.googleTrips.join()} ${fake.claims.join()}`,
  );
  check(
    "  the phone's upload is now the account's, and no token stays",
    owners(fake)[0] === ACCOUNT_ID && (await claimOf(page)) === null,
    owners(fake).join(),
  );
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// ----------------------- joining off in the project: one trip, a sign-in with a claim
{
  const { page, fake } = await phone({ uploaded: ['up-1'] });
  fake.isManualLinkingOn = false;
  await tripToGoogle(page);
  await finishProfile(page);
  const made = fake.googleUsers.get(fake.google.sub);
  check(
    'with joining off, an anonymous phone signs in to a new account and its upload is claimed',
    fake.googleTrips.join() === 'sign-in' && made !== ANON_ID && owners(fake)[0] === made,
    `${fake.googleTrips.join()} ${owners(fake).join()}`,
  );
}

// ------------- no user at all, from Create an account: the account with that email signs in
{
  const { page, fake, errors } = await phone({ isAnonymous: false });
  fake.google = { sub: 'google-juan', email: ACCOUNT.email };
  await page.getByRole('button', { name: 'Create an account' }).click();
  await tripToGoogle(page);
  await start(page).waitFor({ timeout: 15000 });
  check(
    "a phone with no user signs in, to the account that has the Google account's email",
    fake.googleTrips.join() === 'sign-in' &&
      fake.googleUsers.get('google-juan') === ACCOUNT_ID &&
      fake.claims.length === 0,
    `${fake.googleTrips.join()} ${fake.claims.join()}`,
  );
  check('  no page errors', errors.length === 0, errors.join(' | '));
}

// ------------------------------------------------- turned down on Google's page
{
  const { page, fake } = await phone({ uploaded: ['up-1'] });
  fake.next.google = 'cancel';
  await tripToGoogle(page);
  await page.getByRole('alert').waitFor({ timeout: 15000 });
  check(
    'turned down on Google, the page says it did not finish and the phone stays as it was',
    /didn.t finish/.test((await page.getByRole('alert').textContent()) ?? '') &&
      fake.users.get(ANON_ID)?.isAccount === false &&
      new URL(page.url()).search === '',
    page.url(),
  );
}

await browser.close();
tally();
