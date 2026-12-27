// A route's draft made and opened again to edit, on a computer and on a phone, and approved from its
// form: what save-edit-test and save-approve-test share, on the stand-in of save-studio.mjs.
import { waitFor } from './harness.mjs';
import {
  approveAll,
  at,
  directionsOf,
  done,
  draftOf,
  drafted,
  drawLine,
  P1,
  P2,
  page,
  saveButton,
  tables,
} from './save-studio.mjs';

/** The points of a route drawn `lat` north of the ground's middle, between the two hintuans. */
export const pointsAt = (lat) => [P1, at(-0.002, lat), at(0.002, lat), P2];
/** A draft to edit: of a new route, or of an approved one whose via the editor has changed. */
export async function keepDraft({ isNew, lat, via }) {
  await drawLine(pointsAt(lat));
  await page.getByLabel('Via (if applicable)').fill(isNew ? via : `${via} before`);
  await saveButton().click();
  await drafted();
  if (isNew) return;
  await approveAll();
  await openToEdit(page, lat);
  await done();
  await page.getByLabel('Via (if applicable)').fill(via);
  await saveButton().click();
  await drafted();
}
const placeOn = async (p, ll) => {
  await p.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 5000 });
  const canvas = await p.locator('canvas.maplibregl-canvas').boundingBox();
  const [x, y] = await p.evaluate((c) => {
    const q = window.__map.project(c);
    return [q.x, q.y];
  }, ll);
  return [canvas.x + x, canvas.y + y];
};
export const pressAt = async (p, ll) => {
  const [x, y] = await placeOn(p, ll);
  if (p === page) await p.mouse.click(x, y);
  else await p.touchscreen.tap(x, y);
  await p.waitForTimeout(400);
};
export const pointsOn = (p) =>
  p.evaluate(async () => (await window.__src('draw-points'))?.features.length ?? 0);
/** Edit route on the editor's own draft: from its card, or at once for a new route on a phone. */
export async function openToEdit(p, lat) {
  await p.evaluate(
    (c) => {
      window.__map.jumpTo({ center: c, zoom: 14.5 });
    },
    at(0, 0),
  );
  await p.waitForTimeout(400);
  await pressAt(p, at(0, lat));
  const edit = p.getByRole('button', { name: 'Edit route' });
  await waitFor(async () => (await edit.count()) > 0 || (await pointsOn(p)) > 0);
  if (await edit.count()) await edit.press('Enter');
  await waitFor(async () => (await pointsOn(p)) > 0);
  await p.waitForTimeout(600);
}
/** On a phone, from the route's details back to its line, its list of points open. */
export async function openPoints(p) {
  await p.getByRole('button', { name: 'Back to the line' }).tap();
  await p.getByRole('button', { name: 'Show the points' }).first().tap();
  await p.getByRole('button', { name: /^Point 2:/ }).waitFor({ timeout: 5000 });
}
/** Approve on the page's form; the route as it is published then, and its line. */
export async function approveOn(p, via) {
  // On a computer the line comes first, the form with Approve after its Next.
  const next = p.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  await p.getByRole('button', { name: 'Approve', exact: true }).press('Enter');
  const routeNow = () => tables.route.find((r) => r.via === via && r.status === 'approved');
  await waitFor(async () => !!routeNow() && !draftOf('route', routeNow().id));
  // The drawing ends with it, and the one kept on the device with the drawing.
  await p.getByTestId('draw-toolbar').waitFor({ state: 'detached', timeout: 5000 });
  return { route: routeNow(), line: directionsOf(routeNow()?.id).find((v) => v.shape) };
}
