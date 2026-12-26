/**
 * On to what is saved, from a drawing under way: a route's panel stands over the map from the first
 * point, and its Next goes to the route's details; a hotspot's sidebar already stands beside a
 * computer's map; elsewhere the toolbar's Done opens the form.
 */
export async function openDetails(page) {
  const next = page.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  else if (!(await page.getByTestId('sidebar').isVisible()))
    await page.getByRole('button', { name: /Done/ }).click();
}
