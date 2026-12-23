// The names a contributor's phone keeps things under. Storage belongs to the site, not the page, so
// Record finds an unsent ride, the sign-in and every answer wherever in para.ph it is opened, for
// as long as no name here changes. A name changed is a ride stuck on a phone: add a new one and
// read the old one too, never rename.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/phone-storage-names-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { EARLIEST_SENT_VERSION } from '../../src/features/contribute/consent/consent-version.ts';

/** Each name as its file writes it, quotes and all, so a comment naming it does not count. */
const NAMES = {
  'contribute/storage/recording-store.ts': [
    "'para-contribute'",
    "'recordings'",
    "'fixes'",
    "'thumbnails'",
  ],
  'contribute/storage/hidden-rides.ts': ["'para-hidden-rides'"],
  'contribute/storage/saved-recordings-channel.ts': ["'para-saved-recordings'"],
  'contribute/storage/rides-claim.ts': ["'para.contribute.rides-claim'"],
  'contribute/recorder/recorder-lock.ts': ["'para-recorder'"],
  'contribute/api/contribute-client.ts': ["'para.contributor-auth'"],
  'contribute/api/account.ts': ["'para.contributor-profile'"],
  'contribute/api/account-deletion.ts': ["'para.contributor-deletion'"],
  'contribute/api/claim-token.ts': ["'para.contributor-claim'"],
  'contribute/api/google-attempt.ts': ["'para.contributor-google'"],
  'contribute/api/pending-sign-up.ts': ["'para.pending-sign-up'"],
  'contribute/consent/agreement.ts': ['`para.contributor-consent.${version}.${accountId}`'],
  'contribute/consent/use-earlier-choice.ts': [
    '`para.contribute.earlier.${EARLIEST_SENT_VERSION}`',
  ],
  'contribute/native/battery-dialog-flag.ts': ["'para-battery-dialog-asked'"],
  'contribute/native/keep-recording-flag.ts': ["'para-keep-recording-seen'"],
  'contribute/native-bridge/permissions-screen-flag.ts': ["'para-permissions-screen-seen'"],
  'locator/last-known.ts': ["'para.contributor.last-location.v1'"],
  'routes/map/location-labels.ts': ["'para.location-labels.v1'", "'para.location-labels.v2'"],
};

test('every name a contributor’s phone keeps something under is as it was', () => {
  for (const [file, names] of Object.entries(NAMES)) {
    const source = readFileSync(new URL(`../../src/features/${file}`, import.meta.url), 'utf8');
    for (const name of names) assert.ok(source.includes(name), `${file} no longer has ${name}`);
  }
});

test('the answer about earlier recordings stays under para.contribute.earlier.2', () => {
  assert.equal(EARLIEST_SENT_VERSION, 2);
});
