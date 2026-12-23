// The app's three tabs (src/shared/config/app-tabs.ts), which the public map and the contributor page
// both draw: their order, and that each link lands where the contributor page shows that tab.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/app-tabs-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_TAB_HREF, APP_TABS } from '../../src/shared/config/app-tabs.ts';
import { SCREENS, addressOf } from '../../src/features/contribute/navigation/screen-routes.ts';
import { TOOLBAR_TABS } from '../../src/features/contribute/toolbar/toolbar-tabs.ts';

test('Map, Record and Account, in that order', () => {
  assert.deepEqual(APP_TABS, ['map', 'record', 'account']);
});

test('Map is the public map; Record is the contributor page with no hash, its Start', () => {
  assert.equal(APP_TAB_HREF.map, '/');
  assert.equal(APP_TAB_HREF.record, `/contribute/${addressOf(SCREENS.record.hash)}`);
});

test("Account is the contributor page's Account screen", () => {
  assert.equal(APP_TAB_HREF.account, `/contribute/${SCREENS.profile.hash}`);
});

test("the contributor page's toolbar has every app tab, and History for a build with no accounts", () => {
  for (const tab of APP_TABS) assert.ok(TOOLBAR_TABS.includes(tab), tab);
  assert.deepEqual(
    TOOLBAR_TABS.filter((tab) => !APP_TABS.includes(tab)),
    ['history'],
  );
});
