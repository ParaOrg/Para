import { leaveBox } from './box-form.mjs';

/**
 * Leaves the drawing without saving it, the way the editor would: by the ✕ of a route's panel, by
 * the arrow of its details or of a hotspot's form first, or by the toolbar's ✕ where there is
 * neither. With points to lose, Para's own dialog asks first, and Discard answers it.
 */
export async function discardDrawing(page) {
  const cross = page.getByRole('button', { name: /^Discard this/ });
  const back = page.getByTestId('route-panel').getByRole('button', { name: 'Back to the line' });
  const close = page.getByTestId('route-panel').getByRole('button', { name: 'Close', exact: true });
  const wayOut = cross.or(close);
  const box = page.getByTestId('hotspot-panel');
  await wayOut.or(back).or(box).first().waitFor({ timeout: 5000 });
  if (await back.isVisible()) await back.click();
  if (await box.isVisible()) await leaveBox(page);
  else await wayOut.first().click();
  const question = page.getByTestId('leave-dialog');
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="leave-dialog"]') ||
      !document.querySelector('[data-testid="draw-toolbar"], [data-testid="route-panel"]'),
    null,
    { timeout: 5000 },
  );
  if (await question.count())
    await question.getByRole('button', { name: 'Discard', exact: true }).click();
  for (const id of ['draw-toolbar', 'route-panel'])
    await page.getByTestId(id).waitFor({ state: 'detached', timeout: 5000 });
}
