// History on the contributor page in a build with accounts: it lives inside Account, reached by
// the Account tab and then Account's "Your recordings" row. (A build with no accounts keeps
// History as a tab of its own; contribute-test drives that one.)

/**
 * Opens History the way a contributor does, from Record or Account: the Account tab (unless
 * Account is already showing, where its tab is words, not a button), then Your recordings.
 */
export async function openHistoryThroughAccount(page) {
  const accountTab = page
    .getByRole('navigation', { name: 'Screens' })
    .locator('[data-tab="account"]');
  await accountTab.waitFor({ timeout: 15000 });
  if ((await accountTab.evaluate((tab) => tab.tagName)) === 'BUTTON') await accountTab.click();
  await page.getByRole('button', { name: 'Your recordings' }).click();
  await page.getByRole('heading', { level: 1, name: 'History' }).waitFor();
}
