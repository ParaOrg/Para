import { leaveBox } from './box-form.mjs';

/**
 * Leaves the drawing without saving it, the way the editor would: by the toolbar's ✕, or by the
 * form's own way out where the form stands beside the map and the toolbar has no ✕. With points to lose,
 * Para's own dialog asks first, and Discard answers it.
 */
export async function discardDrawing(page) {
  const cross = page.getByRole('button', { name: /^Discard this/ });
  const exit = page.getByTestId('sidebar').getByRole('button', { name: 'Exit', exact: true });
  const box = page.getByTestId('hotspot-panel');
  await cross.or(exit).or(box).first().waitFor({ timeout: 5000 });
  if (await box.isVisible()) await leaveBox(page);
  else await cross.or(exit).first().click();
  const question = page.getByTestId('leave-dialog');
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="leave-dialog"]') ||
      !document.querySelector('[data-testid="draw-toolbar"]'),
    null,
    { timeout: 5000 },
  );
  if (await question.count())
    await question.getByRole('button', { name: 'Discard', exact: true }).click();
  await page.getByTestId('draw-toolbar').waitFor({ state: 'detached', timeout: 5000 });
}
