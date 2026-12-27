// The studio's save flows, signed in, against a stand-in for the database
// (lib/save-studio.mjs): Approve publishes what is on screen, not the draft the
// drawing was opened from. One of four parts, each a CI job of its own; save-test,
// save-ikot-test and save-edit-test are the others. It starts from the ground they
// share, the route between two hintuans drawn both ways, and a third hintuan.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/save-approve-test.mjs # against http://localhost:5173
//
// What it checks, of a new route's draft and of an approved one's: an edit made
// before a reload, one made on a phone before the form opened, and another end
// picked on a phone before a point is looked at are each what Approve publishes;
// no React warnings (the duplicate key).
import { waitFor } from './lib/harness.mjs';
import {
  approveOn,
  keepDraft,
  openPoints,
  openToEdit,
  pointsAt,
  pointsOn,
  pressAt,
} from './lib/draft-edits.mjs';
import {
  approveAll,
  at,
  check,
  drawTheRoute,
  finish,
  hintuan,
  open,
  page,
  tables,
} from './lib/save-studio.mjs';

await drawTheRoute();
await hintuan(at(-0.004, 0.006), 'Stand-in Phase');
await approveAll();
const phase = tables.stop.find((s) => s.name === 'Stand-in Phase');

const DRAFT_KINDS = [
  { isNew: false, name: 'a draft of an approved route', lat: 0.0042 },
  { isNew: true, name: 'a draft of a new route', lat: -0.0042 },
];
for (const { isNew, name, lat } of DRAFT_KINDS) {
  const via = isNew ? 'New Reload Road' : 'Reload Road';
  await approveAll();
  await keepDraft({ isNew, lat, via });
  await openToEdit(page, lat);
  await pressAt(page, pointsAt(lat)[1]);
  await page.keyboard.press('Delete');
  await waitFor(async () => (await pointsOn(page)) === 3);
  await page.reload({ waitUntil: 'load' });
  await waitFor(async () => (await pointsOn(page)) === 3);
  check(
    `${name}, the page reloaded: the drawing is back, and the panel says how old it is`,
    /^Your unsaved drawing is back\. You last changed it (just now|.+ ago)\.$/.test(
      await page.getByTestId('draw-brought-back').innerText(),
    ),
    await page.getByTestId('draw-brought-back').innerText(),
  );
  await page.getByRole('button', { name: 'Next: details' }).waitFor();
  const { line } = await approveOn(page, via);
  check(
    `${name}, a point deleted and the page reloaded: Approve publishes the line without it`,
    line?.control_points.length === 3,
    `${line?.control_points.length} points published`,
  );
}
for (const { isNew, name, lat } of DRAFT_KINDS) {
  const via = isNew ? 'New Phone Edit Road' : 'Phone Edit Road';
  const farLat = lat * 1.3;
  await approveAll();
  await keepDraft({ isNew, lat: farLat, via });
  const handset = await open(true, '/studio/', true);
  await openToEdit(handset, farLat);
  await pressAt(handset, pointsAt(farLat)[1]);
  await handset.getByRole('button', { name: /^Delete/ }).tap();
  await waitFor(async () => (await pointsOn(handset)) === 3);
  await handset.getByRole('button', { name: /Done/ }).tap();
  const { line } = await approveOn(handset, via);
  check(
    `phone: ${name}, a point deleted before Done: Approve publishes the line without it`,
    line?.control_points.length === 3,
    `${line?.control_points.length} points published`,
  );
  await handset.close();
}
for (const { isNew, name, lat } of DRAFT_KINDS) {
  const via = isNew ? 'New Other End Road' : 'Other End Road';
  const farLat = lat * 1.3;
  await approveAll();
  await keepDraft({ isNew, lat: farLat, via });
  const handset = await open(true, '/studio/', true);
  await openToEdit(handset, farLat);
  await handset.getByRole('button', { name: /Done/ }).tap();
  const arrivesAt = handset.getByTestId('save-tail');
  await arrivesAt.tap();
  await handset
    .getByTestId('end-chooser')
    .getByRole('button', { name: /Stand-in Phase/ })
    .first()
    .tap();
  await openPoints(handset);
  await handset.getByRole('button', { name: /^Point 2:/ }).tap();
  await handset.getByTestId('point-bar').waitFor({ timeout: 5000 });
  await handset.getByRole('button', { name: /Done/ }).tap();
  const { route } = await approveOn(handset, via);
  check(
    `phone: ${name}, another B picked and a point looked at: Approve publishes that B`,
    !!phase && route?.tail_stop_id === phase.id,
    `${tables.stop.find((s) => s.id === route?.tail_stop_id)?.name}`,
  );
  await handset.close();
}

await finish('save-approve-test.png');
