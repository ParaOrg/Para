// The terms a recording goes under (src/features/contribute/consent/consent-version.ts): each upload
// says the terms its recording was made under, and recordings from before the second text wait on
// the person's answer. And an account's agreement to them: as the phone keeps it (agreement.ts), and
// how that and Para's record are brought together (consent-rules.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/consent-version-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  forgetAgreement,
  keepAgreement,
  readAgreement,
} from '../../src/features/contribute/consent/agreement.ts';
import { consentFactsOf } from '../../src/features/contribute/consent/consent-facts.ts';
import {
  consentStanding,
  consentSync,
} from '../../src/features/contribute/consent/consent-rules.ts';
import {
  ACCOUNT_CONSENT_VERSION,
  CONSENT_VERSION,
  isEarlierRecording,
  sentConsentVersion,
  shouldAskAboutEarlier,
} from '../../src/features/contribute/consent/consent-version.ts';

const T0 = Date.UTC(2026, 11, 23, 0, 0, 0);
const HOUR = 3_600_000;
/** A yes on the phone that Para does not hold yet, and one it does. */
const PENDING = {
  agreedAt: T0,
  maySell: false,
  mayTrain: true,
  isRecorded: false,
  afterWithdrawal: null,
};
const RECORDED = { ...PENDING, isRecorded: true };
/** Para's record of a yes to the fifth text, and of a withdrawal after it. */
const AGREED = {
  id: 7,
  consentVersion: 5,
  maySell: false,
  mayTrain: false,
  agreedAt: T0,
  withdrawnAt: null,
};
const WITHDRAWN = { ...AGREED, id: 8, withdrawnAt: T0 + HOUR };

const ANA = 'cccccccc-0000-4000-8000-000000000001';
const BEN = 'cccccccc-0000-4000-8000-000000000002';
const stored = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: (key) => stored.delete(key),
  },
});
beforeEach(() => stored.clear());

test('the terms in force are the consent step’s, 5; having an account is still a yes to 4 alone', () => {
  assert.equal(CONSENT_VERSION, 5);
  assert.equal(ACCOUNT_CONSENT_VERSION, 4);
});

test('an upload carries the terms its recording was made under', () => {
  assert.equal(sentConsentVersion(4), 4);
  assert.equal(sentConsentVersion(3), 3);
  assert.equal(sentConsentVersion(2), 2);
});

test('a recording with no terms on it goes under 4, never under later ones it was not made under', () => {
  // The number itself, not CONSENT_VERSION: it must not follow the terms in force as they move on.
  assert.equal(sentConsentVersion(undefined), 4);
});

test('an agreement counts for its own account and its own text only', () => {
  keepAgreement(5, ANA, PENDING);
  assert.deepEqual(readAgreement(5, ANA), PENDING);
  assert.equal(readAgreement(5, BEN), null, 'not for the next person on a shared phone');
  assert.equal(readAgreement(6, ANA), null, 'nor for the text after it');
});

test('the first consent screens’ yes is never read as an agreement, and is left as it was', () => {
  stored.set('para.contribute.consent', 'yes');
  stored.set(`para.contribute.consent.${ANA}`, 'yes');
  assert.equal(readAgreement(5, ANA), null);
  assert.equal(stored.get('para.contribute.consent'), 'yes');
});

test('an agreement taken off the phone is none, and the next person’s stays', () => {
  for (const id of [ANA, BEN]) keepAgreement(5, id, PENDING);
  forgetAgreement(5, ANA);
  assert.equal(readAgreement(5, ANA), null);
  assert.deepEqual(readAgreement(5, BEN), PENDING);
});

test('an agreement the phone cannot read is none', () => {
  stored.set(`para.contributor-consent.5.${ANA}`, 'yes');
  assert.equal(readAgreement(5, ANA), null);
});

test('agreed by the phone’s copy or Para’s record, but only Para’s holding it lets a ride go', () => {
  const standing = (kept, record) => {
    const { hasAgreed, isRecorded } = consentStanding(kept, record, 5);
    return [hasAgreed, isRecorded];
  };
  assert.deepEqual(standing(null, null), [false, false]);
  assert.deepEqual(standing(PENDING, null), [true, false], 'agreed with no signal');
  assert.deepEqual(standing(RECORDED, null), [true, true], 'opened again with no signal');
  assert.deepEqual(standing(null, AGREED), [true, true], 'agreed on another phone');
  assert.deepEqual(standing(null, { ...AGREED, consentVersion: 4 }), [false, false]);
  assert.deepEqual(standing(RECORDED, WITHDRAWN), [false, false], 'withdrawn on another phone');
  assert.deepEqual(standing({ ...PENDING, afterWithdrawal: 8 }, WITHDRAWN), [true, false]);
});

test('a yes that waited on the phone goes to Para, and one Para lost goes again', () => {
  assert.equal(consentSync(null, null, 5), 'none');
  assert.equal(consentSync(PENDING, null, 5), 'give');
  assert.equal(consentSync(RECORDED, null, 5), 'give');
  assert.equal(consentSync(RECORDED, AGREED, 5), 'adopt');
  assert.equal(consentSync(null, AGREED, 5), 'adopt');
});

test('an answer Para never had is given whenever Para took another phone’s, so a no is never lost', () => {
  // agreedAt is when Para took it: another phone's older yes may have reached it only just now.
  for (const agreedAt of [T0 - HOUR, T0 + 60_000, T0 + HOUR]) {
    const theirs = { ...AGREED, maySell: true, agreedAt };
    assert.equal(consentSync({ ...PENDING, maySell: false }, theirs, 5), 'give');
  }
});

test('a withdrawal ends every yes given without knowing of it, whatever the clocks say', () => {
  assert.equal(consentSync(RECORDED, WITHDRAWN, 5), 'forget');
  assert.equal(consentSync({ ...PENDING, agreedAt: T0 + HOUR }, WITHDRAWN, 5), 'forget');
  assert.equal(consentSync(null, WITHDRAWN, 5), 'none');
  const again = { ...PENDING, afterWithdrawal: WITHDRAWN.id };
  assert.equal(consentSync(again, WITHDRAWN, 5), 'give-again');
  assert.equal(consentSync(again, { ...WITHDRAWN, id: 9 }, 5), 'forget', 'withdrawn once more');
  assert.equal(consentSync({ ...again, isRecorded: true }, WITHDRAWN, 5), 'forget');
});

test('an account is told where it stands by Para’s record, or by its own yes still on its way', () => {
  const told = (kept, record) => consentFactsOf(kept, record, 5);
  const agreed = (at, maySell, mayTrain) => ({
    state: 'agreed',
    at,
    choices: { maySell, mayTrain },
  });
  assert.deepEqual(told(null, undefined), { state: 'unknown' }, 'Para has not answered');
  assert.deepEqual(told(null, null), { state: 'none' });
  assert.deepEqual(told(null, { ...AGREED, consentVersion: 4 }), { state: 'none' });
  assert.deepEqual(told(RECORDED, undefined), agreed(T0, false, true), 'opened with no signal');
  assert.deepEqual(told({ ...RECORDED, agreedAt: 1 }, AGREED), agreed(T0, false, false));
  assert.deepEqual(told({ ...PENDING, agreedAt: 1 }, AGREED), agreed(1, false, true));
  assert.deepEqual(told(RECORDED, WITHDRAWN), { state: 'withdrawn', at: T0 + HOUR });
  assert.deepEqual(told({ ...PENDING, afterWithdrawal: 8 }, WITHDRAWN), agreed(T0, false, true));
});

test('a recording is earlier unless it was made under the second text or later', () => {
  assert.equal(isEarlierRecording(undefined), true);
  assert.equal(isEarlierRecording(1), true);
  assert.equal(isEarlierRecording(2), false);
  assert.equal(isEarlierRecording(3), false);
  assert.equal(isEarlierRecording(CONSENT_VERSION), false);
});

test('the earlier-recordings question shows only when signed in, with no answer yet and something unsent', () => {
  const base = { hasConsent: true, hasAnswered: false, unsentEarlierCount: 2 };
  assert.equal(shouldAskAboutEarlier(base), true);
  assert.equal(shouldAskAboutEarlier({ ...base, hasConsent: false }), false);
  assert.equal(shouldAskAboutEarlier({ ...base, hasAnswered: true }), false);
  assert.equal(shouldAskAboutEarlier({ ...base, unsentEarlierCount: 0 }), false);
});
