/**
 * On from the box of a hotspot being drawn to its details, where its names and its saves are
 * (Next: details); nothing to press where its form stands there already. Gives back the form.
 */
export async function toBoxDetails(page) {
  const panel = page.getByTestId('hotspot-panel');
  await panel.waitFor({ timeout: 10000 });
  const next = panel.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  await panel.getByRole('button', { name: 'Back to the box' }).waitFor({ timeout: 5000 });
  return panel;
}

/** Back from a hotspot's details to its box, whose corners a click on the map adds to again. */
export async function toBox(page) {
  const panel = page.getByTestId('hotspot-panel');
  const back = panel.getByRole('button', { name: 'Back to the box' });
  if (await back.isVisible()) await back.click();
  await panel.getByRole('button', { name: 'Next: details' }).waitFor({ timeout: 5000 });
  return panel;
}

/** Leaves a hotspot's drawing by its form's arrow, from its details by way of its box. */
export async function leaveBox(page) {
  const panel = await toBox(page);
  await panel.getByRole('button', { name: 'Leave the drawing' }).click();
}
