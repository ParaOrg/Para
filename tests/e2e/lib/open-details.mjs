import { toBoxDetails } from './box-form.mjs';

/**
 * On to what is saved, from a drawing under way: the Next of a route's panel or of a hotspot's
 * form goes to its details, where nothing is left to press; signed out, the toolbar's Done asks
 * for the sign-in.
 */
export async function openDetails(page) {
  if (await page.getByTestId('hotspot-panel').isVisible()) {
    await toBoxDetails(page);
    return;
  }
  const next = page.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  else if (!(await page.getByTestId('sidebar').isVisible()))
    await page.getByRole('button', { name: /Done/ }).click();
}
