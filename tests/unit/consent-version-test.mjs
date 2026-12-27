// The terms a recording goes under (src/features/contribute/consent/consent-version.ts, agreement.ts): having an
// account is the agreement today, each upload says the terms its recording was made under, and
// recordings from before the second text wait on the person's answer.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/consent-version-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  agreedVersion,
  forgetAgreement,
  keepAgreement,
} from '../../src/features/contribute/consent/agreement.ts';
import {
  CONSENT_VERSION,
  hasAgreed,
  isEarlierRecording,
  sentConsentVersion,
  shouldAskAboutEarlier,
} from '../../src/features/contribute/consent/consent-version.ts';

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

test('the current terms are version 4: agreed by having an account, no screen shown', () => {
  assert.equal(CONSENT_VERSION, 4);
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

test('having an account agrees to 4 with nothing kept, and to no later text', () => {
  assert.equal(agreedVersion(ANA), 4);
  assert.equal(hasAgreed(agreedVersion(ANA)), true);
  assert.equal(agreedVersion(ANA, 5), 4);
  assert.equal(hasAgreed(agreedVersion(ANA, 5), 5), false);
  assert.equal(agreedVersion(null, 5), 4);
});

test('an agreement counts for its own account and its own text only', () => {
  keepAgreement(5, ANA, { agreedAt: 1_000, maySell: false, mayTrain: true });
  assert.equal(agreedVersion(ANA, 5), 5);
  assert.equal(hasAgreed(agreedVersion(ANA, 5), 5), true);
  assert.equal(agreedVersion(BEN, 5), 4, 'not for the next person on a shared phone');
  assert.equal(hasAgreed(agreedVersion(ANA, 6), 6), false, 'nor for the text after it');
});

test('the first consent screens’ yes is never read as an agreement, and is left as it was', () => {
  stored.set('para.contribute.consent', 'yes');
  stored.set(`para.contribute.consent.${ANA}`, 'yes');
  assert.equal(agreedVersion(ANA, 5), 4);
  assert.equal(stored.get('para.contribute.consent'), 'yes');
});

test('an agreement taken off the phone is none, and the next person’s stays', () => {
  for (const id of [ANA, BEN]) {
    keepAgreement(5, id, { agreedAt: 1_000, maySell: false, mayTrain: false });
  }
  forgetAgreement(5, ANA);
  assert.equal(hasAgreed(agreedVersion(ANA, 5), 5), false);
  assert.equal(hasAgreed(agreedVersion(BEN, 5), 5), true);
});

test('an agreement the phone cannot read is none', () => {
  stored.set(`para.contributor-consent.5.${ANA}`, 'yes');
  assert.equal(agreedVersion(ANA, 5), 4);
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
