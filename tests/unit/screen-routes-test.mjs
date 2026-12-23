// The contributor page's screen registry (src/features/contribute/navigation/screen-routes.ts): each
// screen a hash opens, its place in the toolbar's order, and its tab.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/screen-routes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCREENS,
  addressOf,
  orderOf,
  screenHashOf,
} from '../../src/features/contribute/navigation/screen-routes.ts';

const screens = Object.values(SCREENS);

test('no two screens share a hash', () => {
  const hashes = screens.map((screen) => screen.hash);
  assert.equal(new Set(hashes).size, hashes.length);
});

test('no two screens share an order, but the screens side by side inside Account settings', () => {
  const orders = screens
    .filter((screen) => screen !== SCREENS.deleteAccount && screen !== SCREENS.agreement)
    .map((screen) => screen.order);
  assert.equal(new Set(orders).size, orders.length);
  assert.equal(SCREENS.deleteAccount.order, SCREENS.changePassword.order);
  assert.equal(SCREENS.agreement.order, SCREENS.changePassword.order);
});

test('every screen has a hash of its own, Record too', () => {
  assert.equal(SCREENS.record.hash, '#record');
  for (const screen of screens) assert.match(screen.hash, /^#[a-z-]+$/);
});

test('an address with no hash is still Record, and a move to Record still leaves none', () => {
  assert.equal(screenHashOf(''), SCREENS.record.hash);
  assert.equal(orderOf(''), orderOf('#record'));
  assert.equal(addressOf(SCREENS.record.hash), '');
});

test('a move to any other screen writes its own hash', () => {
  for (const { hash } of screens.filter((screen) => screen !== SCREENS.record)) {
    assert.equal(addressOf(hash), hash);
    assert.equal(screenHashOf(hash), hash);
  }
});

test('orderOf finds a screen by its hash, and nothing for any other', () => {
  assert.equal(orderOf('#record'), 0);
  assert.equal(orderOf('#history'), 2.5);
  assert.equal(orderOf('#delete-account'), 4);
  assert.equal(orderOf('#nowhere'), undefined);
});
