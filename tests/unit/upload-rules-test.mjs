// What the contributor page decides about an upload before and after sending it
// (src/features/contribute/uploads/upload-rules.ts, upload-failures.ts): which recordings go on their own,
// where an upload stands by what the phone keeps, which still have to go, which an editor has
// removed from Para, and what an upload error stands for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/upload-rules-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CONSENT_VERSION } from '../../src/features/contribute/consent/consent-version.ts';
import { UploadError } from '../../src/features/contribute/api/upload-problem.ts';
import { FAILED, problemOfError } from '../../src/features/contribute/uploads/upload-failures.ts';
import {
  isDeletedForGood,
  isGoneFromPara,
  isNotSent,
  isSentOnItsOwn,
  isWaitingToGo,
  maySend,
  removedMarkOf,
  statusUnderConsent,
  storedUploadStatus,
} from '../../src/features/contribute/uploads/upload-rules.ts';

const consented = {
  accountId: 'ana',
  isSignedIn: true,
  hasAgreed: true,
  isAgreementRecorded: true,
  earlier: null,
};
const current = (upload) => ({
  id: 'ride-1',
  owner: 'ana',
  consentVersion: CONSENT_VERSION,
  upload,
});
const earlier = { id: 'ride-0', owner: 'ana', consentVersion: 1 };

test('nothing goes on its own before an account is signed in and has agreed to the terms in force', () => {
  for (const missing of [{ isSignedIn: false }, { hasAgreed: false }]) {
    const gate = { ...consented, ...missing, earlier: 'send' };
    assert.equal(maySend(current(), gate), false);
    assert.equal(isSentOnItsOwn(current(), gate), false);
    assert.deepEqual(storedUploadStatus(current(), true, gate), { state: 'held' });
  }
  assert.equal(isSentOnItsOwn(current(), consented), true);
});

test('a ride goes for its own account alone, whoever else has agreed, and never without an owner', () => {
  const gate = { ...consented, earlier: 'send' };
  for (const owner of ['ben', undefined]) {
    assert.equal(maySend({ ...current(), owner }, gate), false, String(owner));
    assert.equal(isSentOnItsOwn({ ...current(), owner }, gate), false, String(owner));
  }
  assert.equal(maySend({ ...current(), owner: undefined }, { ...gate, accountId: null }), false);
});

test('a recording made before the current consent goes on its own only when the person said send', () => {
  assert.equal(isSentOnItsOwn(earlier, consented), false);
  assert.equal(isSentOnItsOwn(earlier, { ...consented, earlier: 'keep' }), false);
  assert.equal(isSentOnItsOwn(earlier, { ...consented, earlier: 'send' }), true);
  assert.equal(
    isSentOnItsOwn({ id: 'ride-x', owner: 'ana' }, { ...consented, earlier: 'send' }),
    true,
  );
});

test('the stored mark says an upload arrived or was removed, whatever the page can do', () => {
  const uploaded = { state: 'uploaded', at: 5, by: 'me' };
  assert.deepEqual(storedUploadStatus(current(uploaded), false, consented), uploaded);
  assert.deepEqual(storedUploadStatus(current({ state: 'removed', at: 6 }), true, consented), {
    state: 'removed',
    byEditor: false,
  });
  assert.deepEqual(
    storedUploadStatus(current({ state: 'removed', at: 6, byEditor: true }), true, consented),
    { state: 'removed', byEditor: true },
  );
  const deleted = current({ state: 'removed', at: 6, forGood: true });
  assert.equal(storedUploadStatus(deleted, true, consented).forGood, true);
  assert.equal(isDeletedForGood(deleted), true);
  assert.equal(isDeletedForGood(current(uploaded)), false);
});

test('with no mark it is unavailable, waiting, or held on the phone', () => {
  assert.deepEqual(storedUploadStatus(current(), false, consented), { state: 'unavailable' });
  assert.deepEqual(storedUploadStatus(current(), true, consented), { state: 'waiting' });
  assert.deepEqual(storedUploadStatus(earlier, true, consented), { state: 'held' });
});

test('agreed, but Para does not hold it yet: nothing goes, and the ride says it waits for that', () => {
  const gate = { ...consented, isAgreementRecorded: false };
  assert.equal(maySend(current(), gate), false);
  assert.equal(isSentOnItsOwn(current(), gate), false);
  assert.deepEqual(storedUploadStatus(current(), true, gate), { state: 'waiting' });
  assert.deepEqual(storedUploadStatus(earlier, true, gate), { state: 'held' });
  const pending = { state: 'waiting', isAgreementPending: true };
  for (const state of ['waiting', 'checking', 'failed']) {
    assert.deepEqual(statusUnderConsent({ state }, gate), pending, state);
  }
  for (const state of ['uploading', 'uploaded', 'removed', 'held']) {
    assert.deepEqual(statusUnderConsent({ state }, gate), { state }, state);
  }
});

test('until its account agrees, a ride not on Para says it waits for that, whatever came before', () => {
  const gate = { ...consented, hasAgreed: false, isAgreementRecorded: false };
  for (const state of ['waiting', 'checking', 'failed', 'held']) {
    const status = statusUnderConsent({ state }, gate);
    assert.deepEqual(status, { state: 'held', needsConsent: true }, state);
    assert.equal(isNotSent(status), true, 'and is still not sent, for Log out to say so');
  }
  const removed = { state: 'removed', byEditor: true };
  assert.deepEqual(statusUnderConsent(removed, gate), { ...removed, needsConsent: true });
  for (const status of [{ state: 'uploading' }, { state: 'uploaded', at: 5, by: 'me' }]) {
    assert.equal(statusUnderConsent(status, gate), status);
  }
  assert.equal(statusUnderConsent(removed, consented), removed);
  assert.equal(statusUnderConsent(removed, { ...gate, isSignedIn: false }), removed);
});

test('waiting, checking, uploading and failed still have to go; the rest do not', () => {
  for (const state of ['waiting', 'checking', 'uploading', 'failed']) {
    assert.equal(isWaitingToGo({ state }), true, state);
  }
  for (const state of ['uploaded', 'removed', 'held', 'unavailable']) {
    assert.equal(isWaitingToGo({ state }), false, state);
  }
});

test('not sent: those still to go, and those held back as made before the current consent', () => {
  for (const state of ['waiting', 'checking', 'uploading', 'failed', 'held']) {
    assert.equal(isNotSent({ state }), true, state);
  }
  for (const state of ['uploaded', 'removed', 'unavailable']) {
    assert.equal(isNotSent({ state }), false, state);
  }
});

test('an upload is gone from Para only when this identity made it and Para no longer has it', () => {
  const mine = current({ state: 'uploaded', at: 5, by: 'me' });
  assert.equal(isGoneFromPara(mine, 'me', new Set(), 6), true);
  assert.equal(isGoneFromPara(mine, 'me', new Set(), 5), false, 'it arrived as Para was asked');
  assert.equal(isGoneFromPara(mine, 'me', new Set(['ride-1']), 6), false);
  assert.equal(isGoneFromPara(mine, 'someone-else', new Set(), 6), false);
  assert.equal(isGoneFromPara(current(), 'me', new Set(), 6), false);
  assert.equal(isGoneFromPara(current({ state: 'removed', at: 5 }), 'me', new Set(), 6), false);
});

test('an upload gone from Para is its person’s own deletion if sent before they withdrew', () => {
  const HOUR = 3_600_000;
  const sentAt = (at) => current({ state: 'uploaded', at, by: 'ana' });
  const byEditor = { state: 'removed', at: 9, byEditor: true };
  const forGood = { state: 'removed', at: 9, forGood: true };
  assert.deepEqual(removedMarkOf(sentAt(HOUR), null, 9), byEditor);
  assert.deepEqual(removedMarkOf(sentAt(HOUR), 2 * HOUR, 9), forGood);
  assert.deepEqual(removedMarkOf(sentAt(2 * HOUR + 60_000), 2 * HOUR, 9), forGood, 'a fast clock');
  assert.deepEqual(removedMarkOf(sentAt(3 * HOUR), 2 * HOUR, 9), byEditor, 'after agreeing again');
});

test('an upload error stands for its own problem, and anything else for no signal', () => {
  assert.equal(problemOfError(new UploadError('day-cap', 'too many')), 'day-cap');
  assert.equal(problemOfError(new Error('network')), 'offline');
  assert.equal(problemOfError('nope'), 'offline');
});

test('every failure has a sentence and a brief reason, and only passing ones are tried again', () => {
  const retried = Object.keys(FAILED).filter((reason) => FAILED[reason].willRetry);
  assert.deepEqual(retried.sort(), ['day-cap', 'not-accepting', 'offline']);
  for (const failure of Object.values(FAILED)) {
    assert.ok(failure.message.length > 0 && failure.brief.length > 0);
  }
});
