import { toBoxDetails } from './box-form.mjs';

/**
 * On to what is saved, from a drawing under way: the Next of a route's panel or of a hotspot's
 * form goes to its details, where nothing is left to press; signed out, the toolbar's Done asks
 * for the sign-in.
 */
export async function openDetails(page) {
  const boxForm = page.getByTestId('hotspot-panel');
  const next = page.getByRole('button', { name: 'Next: details' });
  const sidebar = page.getByTestId('sidebar');
  const finish = page.getByRole('button', { name: /Done/ });
  // A route's drawing opens once its draft is read. Asked one by one before that, Next is not there
  // yet and the panel a moment later is, which reads as the details with nothing left to press.
  await boxForm.or(next).or(sidebar).or(finish).first().waitFor();
  if (await boxForm.isVisible()) await toBoxDetails(page);
  else if (await next.isVisible()) await next.click();
  else if (!(await sidebar.isVisible())) await finish.click();
}
