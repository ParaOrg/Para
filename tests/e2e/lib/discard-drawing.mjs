/**
 * Leaves the drawing without saving it, the way the editor would: by the ✕ of a route's panel, by
 * Exit in its details or beside a hotspot, or by the toolbar's ✕ where there is no panel. With points to lose,
 * Para's own dialog asks first, and Discard answers it.
 */
export async function discardDrawing(page) {
  const cross = page.getByRole('button', { name: /^Discard this/ });
  const exit = page.getByTestId('sidebar').getByRole('button', { name: 'Exit', exact: true });
  const close = page.getByTestId('route-panel').getByRole('button', { name: 'Close', exact: true });
  await cross.or(exit).or(close).first().click();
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
