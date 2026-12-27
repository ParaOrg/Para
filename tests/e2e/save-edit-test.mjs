// The studio's save flows, signed in, against a stand-in for the database
// (lib/save-studio.mjs): Edit route on a route's facts, the new-place form,
// signing in from Done, and the editor on a phone. One of three parts, each a
// CI job of its own; save-test and save-ikot-test are the others. It starts
// from two hintuans, a route between them drawn both ways, and a second route
// between them by Stand-in Road, made as the other two parts make them.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/save-edit-test.mjs    # against http://localhost:5173
//
// Every save is a draft, approved by the stand-in (approveAll) where a step
// needs the map to move on, as an editor's Approve would.
//
// What it checks, each against the finding it guards (the review's numbers):
// Edit route changing a route's ends and facts, and refusing ends another
// route has and a head–tail swap; the switch in a band of its own and Escape
// leaving a card open under the other maps alone; a new head or tail made from
// the save panel's pickers (a 30 m box at the line's end, a draft of its own,
// the drawn line left alone; Enter on any field saving the place and not the
// route, one draft however many Enters, none before the lines are read, a
// retry storing the same place's draft, a name already a place refused);
// the drawing keys alive after signing in from Done (9); a line back to its
// start; the save panel and the toast on a phone with a notch and a home bar; Approve
// publishing an edit made before the form opened, on a phone and after a
// reload, of a new route's draft and an approved one's; a phone's form keeping what was typed while
// the map is looked at;
// no React warnings (the duplicate key).
import { answerQuestion } from './lib/answer-question.mjs';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { comeBackTo, waitFor } from './lib/harness.mjs';
import {
  approveAll,
  approvedWrites,
  backToMap,
  at,
  BACK,
  body,
  check,
  clickAt,
  directionsOf,
  done,
  draftOf as subjectDraft,
  drafted,
  drawLine,
  drawTheRoute,
  finish,
  go,
  hintuan,
  holdRequests,
  log,
  open,
  openCard,
  OUT,
  P1,
  P2,
  page,
  pointsShown,
  said,
  saveButton,
  stub,
  tables,
  VIA,
  writesSince,
  publishedRoutes,
  remove,
} from './lib/save-studio.mjs';
import { endName, endValue, newPlaceAt, pickEnd } from './lib/route-ends.mjs';

// The ground: the two hintuans, the route between them drawn both ways, and a
// second route between them by Stand-in Road, as save-ikot-test's retry
// leaves it once approved.
const { outRoute, outV } = await drawTheRoute();
await drawLine(VIA);
await page.getByLabel('Via (if applicable)').fill('Stand-in Road');
await saveButton().click();
await drafted();
await approveAll();
let n;
let w;

// ---- 10. Edit route changes the route's facts (stage 11, the owner's ask)
await hintuan(at(-0.004, 0.006), 'Stand-in Phase');
await approveAll();
const phase = tables.stop.find((s) => s.name === 'Stand-in Phase');
await openCard(OUT[1]);
await page.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) > 0);
await done();
check(
  'Edit route unlocks the ends and the facts',
  (await page.getByTestId('save-head').isEnabled()) &&
    (await page.getByLabel('Via (if applicable)').isEnabled()) &&
    (await page.getByLabel('Vehicle').isEnabled()),
);
const lineStatus = async () => (await page.getByTestId('route-status').innerText()).trim();
check(
  '  its pill says the published route is Published while it is as it was',
  (await lineStatus()) === 'Published',
  await lineStatus(),
);
await pickEnd(page, 'save-head', 'Stand-in Phase');
check(
  '  and Not saved once it changes, until a draft is stored',
  (await lineStatus()) === 'Not saved',
  await lineStatus(),
);
// The form asks a jeepney for no signboard: the one the route has is kept.
const signboardBefore = tables.route.find((r) => r.id === outRoute?.id)?.signboard ?? null;
check(
  '  the panel says the change is to both directions',
  /a change here changes both its directions/.test(await body()),
);
n = log.length;
const backId = directionsOf(outRoute?.id).find((v) => v.id !== outV?.id)?.id;
// A terminal link the owner set on this direction, as a hotspot's checklist
// would: Edit route must leave it where it is.
const aTerminal = tables.stop.find((s) => s.kind === 'terminal');
if (aTerminal && outV)
  tables.route_stop.push({ route_variant_id: outV.id, stop_id: aTerminal.id, stop_sequence: 0 });
await saveButton().click();
await drafted();
w = writesSince(n);
const editDraft = subjectDraft('route', outRoute?.id);
check(
  '  Update is a draft of the route — its new head, its signboard kept — and the direction',
  editDraft?.payload.route.head_stop_id === phase?.id &&
    (editDraft.payload.route.signboard ?? null) === signboardBefore &&
    editDraft.payload.directions.length === 2 &&
    approvedWrites(w).length === 0,
  said(w),
);
const editedLinks = editDraft?.payload.directions.find((v) => v.id === outV?.id)?.links ?? [];
check(
  '  the terminal links are left as they are: the one set stays in the draft',
  !!aTerminal && editedLinks.some((l) => l.stop_id === aTerminal.id),
  JSON.stringify(editedLinks),
);
// The draft opened again: the marks on the map stand by its ends, as the form's pickers do.
await openCard(OUT[1]);
await page.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) > 0);
const startMark = page.locator('[data-testid="drawing-end"][data-end="start"]');
await waitFor(async () => (await startMark.getAttribute('data-name')) === 'Stand-in Phase');
check(
  '  opened again, A on the map is named by the draft, not by the approved route',
  (await startMark.getAttribute('data-name')) === 'Stand-in Phase' &&
    (await endValue(page, 'save-head')) !== '',
  await startMark.getAttribute('data-name'),
);
await discardDrawing(page);
await approveAll();
const edited = tables.route.find((r) => r.id === outRoute?.id);
check(
  '  approved, the route row has its new head, and the terminal link stays',
  edited?.head_stop_id === phase?.id &&
    tables.route_stop.some((l) => l.route_variant_id === outV?.id && l.stop_id === aTerminal?.id),
);
// The other direction, not saved here, shares the route: its card reads the
// new end once the list is read again.
// The card is the public map's trip card since 2026-09-30: its ends sit on
// rows of their own, and "origin → destination" is its sheet's name.
const cardName = async () =>
  (await page
    .getByTestId('card')
    .first()
    .getAttribute('aria-label')
    .catch(() => null)) ?? '';
await waitFor(async () => {
  await openCard(BACK[1]);
  return (await cardName()) === 'Stand-in Tail → Stand-in Phase';
  // One try (a jump, a tap and its 700 ms) takes up to 5 s on a slow page,
  // and the list may be read again more than once before the name changes.
}, 120000);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await waitFor(async () => {
  await openCard(OUT[1]);
  return (await cardName()) === 'Stand-in Phase → Stand-in Tail';
}, 120000);
check(
  '  the name follows the new end',
  (await cardName()) === 'Stand-in Phase → Stand-in Tail',
  await cardName(),
);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await openCard(BACK[1]);
check(
  '  and the other direction, which shares the route, is renamed with it',
  directionsOf(outRoute?.id).some((v) => v.id === backId) &&
    (await cardName()) === 'Stand-in Tail → Stand-in Phase',
  await cardName(),
);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await openCard(OUT[1]);
await page.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) > 0);
await done();
await pickEnd(page, 'save-head', 'Stand-in Head');
await page.getByLabel('Via (if applicable)').fill('Stand-in Road');
n = log.length;
/** The route can't be saved: both saves are off, and the reason stands over them. */
const isHeldOff = async () =>
  (await saveButton().isDisabled()) &&
  (await page.getByRole('button', { name: 'Publish', exact: true }).isDisabled()) &&
  (await page.getByTestId('save-reason').isVisible());
check(
  'ends that another route already has are refused in a plain sentence',
  /Another route already runs between these two places/.test(await body()) && (await isHeldOff()),
  (await body()).slice(-200),
);
check('  and nothing is written', writesSince(n).length === 0, said(writesSince(n)));
await pickEnd(page, 'save-head', 'Stand-in Tail');
await pickEnd(page, 'save-tail', 'Stand-in Phase');
n = log.length;
check(
  'head and tail swapped are refused: the route would turn round',
  /The ends are the other way round/.test(await body()) && (await isHeldOff()),
  (await body()).slice(-200),
);
check('  and nothing is written', writesSince(n).length === 0, said(writesSince(n)));
await backToMap();
await discardDrawing(page);
await page.waitForTimeout(300);

// ---- 10b. The Studio bar, and a card left open under another map
{
  const mapOf = () => new URL(page.url()).searchParams.get('map');
  /** The text of the button under the middle of the named button, or null if something else is. */
  const reachable = (locator) =>
    locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return hit?.closest('button') === el;
    });
  const band = await page.getByTestId('studio-top-bar').evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { top: b.top, bottom: b.bottom, width: b.width };
  });
  check(
    "the switch is in the Studio bar, 56 px high, across the page's top edge",
    band.top === 0 &&
      band.bottom === 56 &&
      band.width === 1280 &&
      (await page.getByTestId('studio-top-bar').getByRole('radiogroup').isVisible()),
    JSON.stringify(band),
  );
  const account = page.getByRole('button', { name: /^Account, / });
  for (const width of [768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(400);
    const isAccountReachable = await reachable(account);
    await account.click();
    check(
      `at ${width} px the account button is clickable, clear of the switch, and so are its menu's Change password and Sign out`,
      isAccountReachable &&
        (await reachable(page.getByRole('menuitem', { name: 'Change password' }))) &&
        (await reachable(page.getByRole('menuitem', { name: 'Sign out' }))),
    );
    await account.click();
    await page.getByRole('menu').waitFor({ state: 'detached' });
  }
  await page.setViewportSize({ width: 1024, height: 800 });
  await openCard(OUT[1]);
  await page.waitForTimeout(500);
  check(
    'at 1024 px the route line detail stands in the left panel, its Export clickable, clear of the switch',
    await reachable(page.getByTestId('route-line-detail').getByRole('button', { name: 'Export' })),
  );
  const cardOpen = async () => await page.getByTestId('route-line-detail').isVisible();
  await page.getByRole('radio', { name: 'Playground' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.locator('label', { hasText: 'Playground' }).click();
  await page.waitForTimeout(400);
  check(
    'Escape on another map leaves the detail open in the Playground alone',
    mapOf() === 'playground' && (await cardOpen()),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('  and Escape in the Playground still closes it', !(await cardOpen()));
  // Opened on its own, it goes back to its route listed with those sharing an end, as on the
  // public map (the owner, 2026-11-27); that list closes by Escape too.
  const chooser = page.getByTestId('chooser');
  check('  back to its route listed with those sharing an end', await chooser.isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('  and Escape closes that list', (await chooser.count()) === 0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
}

// ---- 10c. A new head and tail made from the save panel, the line left alone
{
  const draftOf = () => page.evaluate(() => localStorage.getItem('para.draft.v1'));
  const L = [at(-0.003, 0.02), at(0, 0.0212), at(0.003, 0.02)];
  await go(at(0, 0.02), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  for (const p of L) await clickAt(p, 300);
  await done();
  const draftBefore = await draftOf();
  // Where the clicks landed, a pixel's worth off the points asked for.
  const line = JSON.parse(draftBefore).controlPoints;
  const form = (end) =>
    page.getByRole('group', {
      name: `New place for the ${end === 'head' ? 'origin' : 'destination'}`,
    });
  const isFocused = (locator) => locator.evaluate((e) => e === document.activeElement);
  /** The hotspot drafts made here, by the name written on the ground. */
  const placeDrafts = () => tables.draft.filter((d) => d.kind === 'hotspot');
  const placeDraft = (name) => placeDrafts().find((d) => d.payload.stop.name === name);
  const placesBefore = placeDrafts().length;
  const routeDraftsBefore = tables.draft.filter((d) => d.kind === 'route').length;

  const offersNewPlace = async (field) => {
    await page.getByTestId(field).click();
    const list = page.getByTestId('end-chooser');
    const isOffered = await list.getByRole('button', { name: 'New place here' }).isVisible();
    await page.keyboard.press('Escape');
    return isOffered && (await list.count()) === 0;
  };
  check(
    "each end's places end with New place here, and Escape leaves them",
    (await offersNewPlace('save-head')) && (await offersNewPlace('save-tail')),
  );

  await newPlaceAt(page, 'save-head');
  await page.waitForTimeout(300);
  check(
    'the head option opens a form inside the panel: Terminal chosen, focus on the ground name',
    (await form('head').isVisible()) &&
      (await form('head').getByLabel('Terminal').isChecked()) &&
      (await isFocused(form('head').getByLabel(/Ground name/))),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(
    '  Escape closes only the form: the places are there again, their search focused',
    !(await form('head').isVisible()) &&
      (await isFocused(page.getByTestId('end-chooser').getByRole('textbox', { name: 'Place' }))),
  );
  await page.keyboard.press('Escape');
  check(
    '  and Escape again goes back to the details, focus on the end asked about',
    (await saveButton().isVisible()) && (await isFocused(page.getByTestId('save-head'))),
  );

  await newPlaceAt(page, 'save-head');
  // A hintuan at a place that stands, in the name people say it by. A terminal there would be
  // taken (a place may have many; tests/unit/hotspot-checks-test.mjs holds that).
  const taken = tables.stop.find((r) => r.kind === 'terminal');
  await form('head').getByLabel('Hintuan').check();
  await form('head')
    .getByLabel(/Ground name/)
    .fill(taken.informal ?? taken.name);
  await form('head').getByRole('button', { name: 'Save place' }).click();
  await page.waitForTimeout(500);
  check(
    '  a hintuan named as a place that stands is refused in words, with nothing written',
    /is already a place/.test(await form('head').innerText()) &&
      placeDrafts().length === placesBefore,
    (await form('head').innerText()).slice(-160),
  );
  await form('head').getByLabel('Terminal').check();

  let n = log.length;
  await form('head')
    .getByLabel(/Ground name/)
    .fill('Stand-in Newhead');
  await form('head')
    .getByLabel(/Stop name/)
    .fill('Newhead');
  await page.keyboard.press('Enter');
  await waitFor(() => !!placeDraft('Stand-in Newhead'));
  // The save ends when the form closes, not when the draft is stored.
  await form('head').waitFor({ state: 'hidden' });
  const headDraft = placeDraft('Stand-in Newhead');
  const head = headDraft && { id: headDraft.subject_id, ...headDraft.payload.stop };
  const boxOf = (r) => r.area.coordinates[0];
  const metres = ([lng1, lat1], [lng2, lat2]) => {
    const rad = Math.PI / 180;
    const h =
      Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
    return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
  };
  check(
    "the head is created as a terminal with a 30 m box centred on the line's first point",
    !!head &&
      head.kind === 'terminal' &&
      head.informal === 'Newhead' &&
      boxOf(head).length === 5 &&
      Math.abs(metres(boxOf(head)[0], boxOf(head)[1]) - 30) < 0.5 &&
      metres(head.point.coordinates, line[0]) < 0.5,
    '',
  );
  check(
    '  as a draft of its own: one draft of a new place, nothing written to the approved tables',
    headDraft?.is_new === true &&
      writesSince(n).filter((w) => w.table === 'rpc/claim_draft').length === 1 &&
      approvedWrites(writesSince(n)).length === 0,
    said(writesSince(n)),
  );
  check(
    '  the picker shows it, the form is gone, focus is back on the picker',
    (await endName(page, 'save-head')) === 'Newhead' &&
      !(await form('head').isVisible()) &&
      (await isFocused(page.getByTestId('save-head'))),
  );

  await newPlaceAt(page, 'save-tail');
  await page.waitForTimeout(300);
  check(
    'the tail option opens the same form, Hintuan chosen',
    (await form('tail').isVisible()) && (await form('tail').getByLabel('Hintuan').isChecked()),
  );
  await form('tail')
    .getByLabel(/Ground name/)
    .fill('Stand-in Newtail');
  await form('tail').getByRole('button', { name: 'Save place' }).click();
  await waitFor(() => !!placeDraft('Stand-in Newtail'));
  await form('tail').waitFor({ state: 'hidden' });
  const tailDraft = placeDraft('Stand-in Newtail');
  const tail = tailDraft && { id: tailDraft.subject_id, ...tailDraft.payload.stop };
  check(
    "the tail is created as a hintuan with a 30 m box centred on the line's last point",
    !!tail &&
      tail.kind === 'hintuan' &&
      boxOf(tail).length === 5 &&
      Math.abs(metres(boxOf(tail)[0], boxOf(tail)[1]) - 30) < 0.5 &&
      metres(tail.point.coordinates, line[line.length - 1]) < 0.5,
  );
  check(
    '  the drawn line is untouched by both',
    (await draftOf()) === draftBefore && placeDrafts().length === placesBefore + 2,
  );

  n = log.length;
  await saveButton().click();
  await drafted();
  const made = tables.draft.find(
    (d) =>
      d.kind === 'route' &&
      d.payload.route.head_stop_id === head?.id &&
      d.payload.route.tail_stop_id === tail?.id,
  );
  check(
    "the route's draft has the new places as its head and tail",
    !!made && tables.draft.filter((d) => d.kind === 'route').length === routeDraftsBefore + 1,
    said(writesSince(n)),
  );

  // Leave the stand-in as it was for what follows.
  tables.draft = tables.draft.filter((d) => ![made, headDraft, tailDraft].includes(d));
  await page.evaluate(() => localStorage.removeItem('para.draft.v1'));
}

// ---- 10d. The new-place form: what Enter does, one write, a retry, a name already taken
{
  const draftOf = () => page.evaluate(() => localStorage.getItem('para.draft.v1'));
  // A short line out of P1's corner, among the saved lines, so the lines near its ends are read.
  const L = [at(-0.004, 0.0004), at(-0.0035, 0.002)];
  await go(at(-0.004, 0.001), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  for (const p of L) await clickAt(p, 300);
  await done();
  const draftBefore = await draftOf();
  const routeDrafts = () => tables.draft.filter((d) => d.kind === 'route').length;
  const routesBefore = routeDrafts();
  const form = (end) =>
    page.getByRole('group', {
      name: `New place for the ${end === 'Head' ? 'origin' : 'destination'}`,
    });
  /** The drafts of new places with this ground name. */
  const stopsNamed = (name) =>
    tables.draft.filter((d) => d.kind === 'hotspot' && d.payload.stop.name === name);
  /** The place drafts claimed since `n`. */
  const stopWrites = (n) =>
    writesSince(n).filter((w) => w.table === 'rpc/claim_draft' && w.body?.p_kind === 'hotspot');
  const open = async (end) => {
    await newPlaceAt(page, `save-${end.toLowerCase()}`);
    await form(end)
      .getByLabel(/Ground name/)
      .waitFor();
  };
  const taken = tables.stop.find((r) => r.kind === 'terminal');

  // 4. A hintuan named as a place that stands is refused, case and spacing as the pickers group
  // it. A terminal there would be taken: a place may have many.
  await open('Head');
  await form('Head').getByLabel('Hintuan').check();
  await form('Head')
    .getByLabel(/Ground name/)
    .fill(` ${(taken.informal ?? taken.name).toUpperCase()} `);
  let n = log.length;
  // Enter is ignored while nearby lines are loading, just like the disabled
  // Save place button. Exercise name validation only once saving is ready.
  await waitFor(async () => form('Head').getByRole('button', { name: 'Save place' }).isEnabled());
  await page.keyboard.press('Enter');
  await form('Head').getByRole('alert').waitFor();
  check(
    'a hintuan whose ground name is already a place is refused, however it is cased, and nothing is written',
    /is already a place: pick it from the list/.test(await form('Head').innerText()) &&
      stopWrites(n).length === 0,
    (await form('Head').innerText()).slice(-140),
  );
  await page.keyboard.press('Escape');

  // 2. No write before the lines near the box are read; then one box for two quick Enters.
  const release = holdRequests(
    (method, table, u) => method === 'GET' && table === 'route_variant' && /shape/.test(u.search),
  );
  await open('Head');
  await form('Head')
    .getByLabel(/Ground name/)
    .fill('Stand-in Guard');
  n = log.length;
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  check(
    'Enter before the lines near the box are read writes nothing, and Save place waits',
    stopWrites(n).length === 0 &&
      (await form('Head').getByRole('button', { name: 'Save place' }).isDisabled()),
  );
  release();
  await waitFor(async () => form('Head').getByRole('button', { name: 'Save place' }).isEnabled());
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await waitFor(() => stopsNamed('Stand-in Guard').length > 0);
  // Only once the form has closed is the next one a new form, not this one still saving.
  await form('Head').waitFor({ state: 'hidden' });
  check(
    'two Enters store one draft of the box, once the lines are in',
    stopsNamed('Stand-in Guard').length === 1 && stopWrites(n).length === 1,
    said(writesSince(n)),
  );

  // 1. Enter on a radio saves the place and leaves the route unsaved.
  await open('Head');
  await form('Head')
    .getByLabel(/Ground name/)
    .fill('Stand-in Radio Head');
  await waitFor(async () => form('Head').getByRole('button', { name: 'Save place' }).isEnabled());
  await form('Head').getByLabel('Hintuan').focus();
  await page.keyboard.press('Enter');
  await waitFor(() => stopsNamed('Stand-in Radio Head').length > 0);
  await form('Head').waitFor({ state: 'hidden' });
  check(
    'Enter on the Hintuan radio saves the place and not the route',
    stopsNamed('Stand-in Radio Head').length === 1 &&
      routeDrafts() === routesBefore &&
      (await saveButton().isVisible()),
  );
  await open('Tail');
  await form('Tail')
    .getByLabel(/Ground name/)
    .fill('Stand-in Radio Tail');
  await waitFor(async () => form('Tail').getByRole('button', { name: 'Save place' }).isEnabled());
  await form('Tail').getByLabel('Terminal').focus();
  await page.keyboard.press('Enter');
  await waitFor(() => stopsNamed('Stand-in Radio Tail').length > 0);
  await form('Tail').waitFor({ state: 'hidden' });
  check(
    '  and on the Terminal radio',
    stopsNamed('Stand-in Radio Tail').length === 1 &&
      routeDrafts() === routesBefore &&
      (await saveButton().isVisible()),
  );

  // 3. A retry after the draft was refused stores the same place, under the same id.
  await open('Tail');
  await form('Tail')
    .getByLabel(/Ground name/)
    .fill('Stand-in Retry');
  await waitFor(async () => form('Tail').getByRole('button', { name: 'Save place' }).isEnabled());
  stub.fault = (method, table) => method === 'POST' && table === 'rpc/claim_draft';
  n = log.length;
  await page.keyboard.press('Enter');
  await waitFor(async () => /refused this one, on purpose/.test(await form('Tail').innerText()));
  const firstTry = stopWrites(n)[0];
  check(
    'a refused draft is said in the form, and nothing is stored',
    /refused this one, on purpose/.test(await form('Tail').innerText()) &&
      stopsNamed('Stand-in Retry').length === 0,
  );
  n = log.length;
  await form('Tail')
    .getByLabel(/Ground name/)
    .press('Enter');
  await form('Tail').waitFor({ state: 'hidden' });
  check(
    '  the retry stores one draft of that place, under the id the first try had',
    stopsNamed('Stand-in Retry').length === 1 &&
      stopsNamed('Stand-in Retry')[0].subject_id === firstTry?.body.p_subject_id &&
      approvedWrites(writesSince(n)).length === 0,
    said(writesSince(n)),
  );
  check('  the drawn line is untouched through all of it', (await draftOf()) === draftBefore);

  // Leave the stand-in as it was for what follows.
  for (const name of [
    'Stand-in Guard',
    'Stand-in Radio Head',
    'Stand-in Radio Tail',
    'Stand-in Retry',
  ])
    tables.draft = tables.draft.filter((d) => !stopsNamed(name).includes(d));
  await backToMap();
  await discardDrawing(page);
  await page.waitForTimeout(300);
}

// ---- 11. Signing in from Done leaves the drawing keys alive
const guest = await open(false, '/studio/?e2e=1');
const guestBody = async () => (await guest.locator('body').innerText()).replace(/\s+/g, ' ');
const gbox = await guest.locator('canvas.maplibregl-canvas').boundingBox();
await guest.evaluate(
  ([c]) => {
    window.__map.jumpTo({ center: c, zoom: 15 });
  },
  [at(0, 0)],
);
await guest.waitForTimeout(400);
await guest.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await guest.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
for (const p of OUT) {
  const q = await guest.evaluate((ll) => {
    const r = window.__map.project(ll);
    return [r.x, r.y];
  }, p);
  await guest.mouse.click(gbox.x + q[0], gbox.y + q[1]);
  await guest.waitForTimeout(300);
}
// Signed out, the toolbar has Done (no form beside the map yet), and its key
// is Ctrl+Enter: plain Enter must not press it, Ctrl+Enter must. Focus off any
// button first, where Enter would press that button itself.
const signInShown = () => guest.getByRole('textbox', { name: 'Email', exact: true }).count();
// Done waits for the router's answers; its key as much as its button.
await waitFor(async () => await guest.getByRole('button', { name: /Done/ }).isEnabled());
await guest.evaluate(() => document.activeElement?.blur?.());
await guest.keyboard.press('Enter');
await guest.waitForTimeout(400);
const afterPlainEnter = await signInShown();
await guest.keyboard.press('Control+Enter');
await guest.waitForTimeout(400);
check(
  'signed out, plain Enter is no shortcut, and Ctrl+Enter is Done, which asks for sign-in',
  afterPlainEnter === 0 && (await signInShown()) === 1,
  `after Enter ${afterPlainEnter}, after Ctrl+Enter ${await signInShown()}`,
);
await guest.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.com');
await guest.getByLabel('Password', { exact: true }).fill('stand-in');
// With a Turnstile site key in the build, Sign in waits for the check.
await guest.waitForFunction(() => !document.querySelector('button[type="submit"]')?.disabled);
await guest.getByLabel('Password', { exact: true }).press('Enter');
await guest.waitForTimeout(1200);
check(
  '  signing in closes the dialog',
  (await guest.getByRole('textbox', { name: 'Email', exact: true }).count()) === 0,
);
const before = Number(
  (await guestBody())
    .match(/\bPoints\s+(\d+)|(\d+) points?\b/)
    ?.slice(1)
    .find(Boolean) ?? 0,
);
await guest.keyboard.press('Control+z');
await guest.waitForTimeout(300);
const after = Number(
  (await guestBody())
    .match(/\bPoints\s+(\d+)|(\d+) points?\b/)
    ?.slice(1)
    .find(Boolean) ?? 0,
);
check(
  '  and Ctrl+Z still undoes (9)',
  before === OUT.length && after === OUT.length - 1,
  `${before} → ${after} points`,
);

// A line that comes back to where it began: the panel's first guess puts one
// place at both ends, and the timeline's two end rows used to share a key.
// Its last point south of the line, 50 m clear of it: one 9 m off, as it was,
// is two pixels at zoom 15, where a click inserts into the line instead. And some
// 17 m east of P1's box, clear of it whatever the pixel rounding: a tap in a box up
// to 60 m across goes to its centre, onto the first point, and the line would close
// as an ikot with no ends. Its end's place is still P1's: the nearest box, however far.
await drawLine([P1, at(0, 0.0012), at(-0.00344, -0.0004)]);
check(
  'a line back to its start guesses one place at both ends',
  (await endValue(page, 'save-head')) !== '' &&
    (await endValue(page, 'save-head')) === (await endValue(page, 'save-tail')),
);
await backToMap();
await discardDrawing(page);
await page.waitForTimeout(300);
// ---- 11b. Unpublish: a published route opened with Edit route, unchanged, offers it in the saves' place
{
  await approveAll();
  const viaRoute = tables.route.find((r) => r.via === 'Stand-in Road');
  await openCard(VIA[1]);
  await page.getByRole('button', { name: 'Edit route' }).click();
  await waitFor(async () => (await pointsShown()) > 0);
  await done();
  const panel = page.getByTestId('sidebar');
  // The sidebar reads the route's draft first: until it knows there is none, it is a draft's.
  await waitFor(async () => await panel.getByRole('button', { name: 'Unpublish' }).isVisible());
  check(
    "a published route, unchanged, has Unpublish at the sidebar's foot, no saves",
    (await panel.getByRole('button', { name: 'Unpublish' }).isVisible()) &&
      (await panel.getByRole('button', { name: 'Publish', exact: true }).count()) === 0 &&
      (await panel.getByRole('button', { name: 'Save as draft' }).count()) === 0,
  );
  const m = log.length;
  await panel.getByRole('button', { name: 'Unpublish' }).click();
  await answerQuestion(page, 'Unpublish');
  await waitFor(async () => (await body()).includes('Unpublished. It is a draft again'));
  check(
    '  Unpublish takes the route down, leaves it a draft, and closes the sidebar',
    writesSince(m).some((x) => x.table === 'rpc/unpublish') &&
      tables.route.find((r) => r.id === viaRoute?.id)?.status === 'taken_down' &&
      tables.draft.some((d) => d.subject_id === viaRoute?.id) &&
      !(await panel.isVisible()),
    said(writesSince(m)),
  );
}

// ---- 12. On a phone: 390×844, a notch of 47 px and a home bar of 34
const phone = await open(true, '/studio/', true);
const rect = (loc) => loc.first().boundingBox();
const overlap = (a, z) =>
  !!a &&
  !!z &&
  a.x < z.x + z.width &&
  z.x < a.x + a.width &&
  a.y < z.y + z.height &&
  z.y < a.y + a.height;
const phoneInfo = await rect(phone.getByRole('button', { name: 'Map data sources' }));
const phoneSignboards = await rect(phone.getByRole('button', { name: 'Signboards', exact: true }));
check(
  "phone: the map's ⓘ sits at the left, 12 px over New, Drafts and Signboards, which clear the home bar",
  !!phoneInfo &&
    !!phoneSignboards &&
    Math.abs(phoneInfo.x - 12) < 1 &&
    Math.abs(phoneSignboards.y - (phoneInfo.y + phoneInfo.height) - 12) < 1 &&
    phoneSignboards.y + phoneSignboards.height <= 844 - 34 &&
    !(await phone.locator('.maplibregl-ctrl-attrib').isVisible()),
  JSON.stringify({ phoneInfo, phoneSignboards }),
);
// The Studio bar clears the notch itself, 48 under it, so the map's own offsets must not add it
// again; on a phone its views fold into one menu button beside "Studio".
const bandBox = await rect(phone.getByTestId('studio-top-bar'));
const accountBox = await rect(phone.getByRole('button', { name: /^Account, / }));
const ctrlBox = await rect(phone.getByRole('button', { name: 'Turn on my location' }));
check(
  'phone: the account button is in the Studio bar, below the notch',
  !!accountBox && accountBox.y >= 47 && accountBox.y + accountBox.height <= 95,
  JSON.stringify(accountBox),
);
check(
  'phone: the views are one menu button, the switch hidden',
  (await phone.getByRole('button', { name: 'Studio view, Playground' }).isVisible()) &&
    (await phone.getByRole('radiogroup', { name: 'Studio view' }).count()) === 0,
);
check(
  'phone: the notch is paid once — the bar ends 48 under it, the map tools within 16 px of it',
  !!bandBox &&
    !!ctrlBox &&
    bandBox.y + bandBox.height === 95 &&
    ctrlBox.y - 95 >= 0 &&
    ctrlBox.y - 95 <= 16,
  JSON.stringify({ bandBox, ctrlBox }),
);
const newPlus = await rect(phone.getByRole('button', { name: 'New route, terminal or hintuan' }));
check(
  'phone: the New + is above the home bar',
  !!newPlus && newPlus.y + newPlus.height <= 844 - 34,
  JSON.stringify(newPlus),
);
await phone.evaluate(
  ([c]) => {
    window.__map.jumpTo({ center: c, zoom: 15 });
  },
  [at(0, 0)],
);
await phone.waitForTimeout(400);
await phone.getByRole('button', { name: 'New route, terminal or hintuan' }).tap();
await phone.getByRole('menuitem', { name: /^Route(?! from)/ }).tap();
const pbox = await phone.locator('canvas.maplibregl-canvas').boundingBox();
for (const p of [P1, at(0, -0.003), P2]) {
  const q = await phone.evaluate((ll) => {
    const r = window.__map.project(ll);
    return [r.x, r.y];
  }, p);
  await phone.touchscreen.tap(pbox.x + q[0], pbox.y + q[1]);
  await phone.waitForTimeout(300);
}
await phone
  .waitForFunction(() => !document.body.innerText.includes('snapping…'), null, { timeout: 15000 })
  .catch(() => {});
await phone.getByRole('button', { name: /Done/ }).tap();
await phone.waitForTimeout(600);
// The sheet is the frame round the form (RouteFormFrame).
const sheet = await rect(
  phone
    .locator('form')
    .filter({ has: phone.getByTestId('save-head') })
    .locator('..'),
);
check(
  'phone: the save panel is a sheet along the foot, the line in sight over it',
  !!sheet &&
    sheet.x === 0 &&
    sheet.width === 390 &&
    sheet.y > 300 &&
    sheet.y + sheet.height === 844,
  JSON.stringify(sheet),
);
const heading = await rect(phone.getByRole('heading').first());
check('  its heading clears the notch', !!heading && heading.y >= 47, JSON.stringify(heading));
check(
  '  no field is focused, so no keyboard springs up',
  await phone.evaluate(() => !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')),
);
/** The phone sheet's fields for a new route: its via and its vehicle, under the buttons that choose its ends. */
const PHONE_SHEET_FIELDS = 2;
// Every field the sheet shows, measured: a list that found nothing would pass
// with nothing checked, so the fields are counted too.
const fieldSizes = await phone.evaluate(() =>
  [...document.querySelectorAll('form input:not([type=checkbox]), form select')]
    .filter((e) => e.getClientRects().length > 0)
    .map((e) => ({
      name: e.getAttribute('aria-label') ?? e.getAttribute('data-testid') ?? e.tagName,
      px: parseFloat(getComputedStyle(e).fontSize),
    })),
);
const small = fieldSizes.filter((f) => f.px < 16);
check(
  '  every field is 16 px, so iOS does not zoom in on it',
  fieldSizes.length >= PHONE_SHEET_FIELDS && small.length === 0,
  `${fieldSizes.length} fields measured, ${small.length} under 16 px: ${JSON.stringify(small)}`,
);
const phoneSave = phone.getByRole('button', { name: 'Save as draft', exact: true });
const saveAt = await rect(phoneSave);
check(
  '  Save shows at the foot, above the home bar',
  !!saveAt && saveAt.y + saveAt.height <= 844 - 34 && saveAt.y > 844 / 2,
  JSON.stringify(saveAt),
);
// The keyboard up: the page 365 px shorter, as interactive-widget=resizes-content makes it.
await phone.getByLabel('Via (if applicable)').fill('Phone Road');
await phone.setViewportSize({ width: 390, height: 479 });
await phone.waitForTimeout(300);
const saveUp = await rect(phoneSave);
check(
  '  and still shows over a keyboard',
  !!saveUp && saveUp.y + saveUp.height <= 479,
  JSON.stringify(saveUp),
);
await phone.setViewportSize({ width: 390, height: 844 });
await phone.waitForTimeout(300);
await phoneSave.tap();
const phoneToast = phone.getByTestId('toast').filter({ hasText: /^Saved/ });
for (let t = 0; t < 50 && (await phoneToast.count()) === 0; t++) await phone.waitForTimeout(100);
const toastAt = await rect(phoneToast);
check(
  'phone: the saved toast fits the screen, below the notch',
  !!toastAt && toastAt.x >= 0 && toastAt.x + toastAt.width <= 390 && toastAt.y >= 47,
  JSON.stringify(toastAt),
);
check('  and does not cover the New +', !overlap(toastAt, newPlus));
// The owner dropped the 44 px floor (2026-10-16): the toast's buttons are
// sized by their padding and text, the same under a finger as under a mouse.
const floored = await phone.evaluate(
  () =>
    [...document.querySelectorAll('[data-testid=toast] button')]
      .map((e) => getComputedStyle(e))
      .filter(
        (c) => !['auto', '0px'].includes(c.minHeight) || !['auto', '0px'].includes(c.minWidth),
      ).length,
);
check('  its buttons have no size floor for a finger', floored === 0, `${floored} floored`);
check(
  'phone: nothing scrolls sideways',
  await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
);

// ---- 13. Approve publishes what is on screen, not the draft the drawing was opened from
/** The points of a route drawn `lat` north of the ground's middle, between the two hintuans. */
const pointsAt = (lat) => [P1, at(-0.002, lat), at(0.002, lat), P2];
/** A draft to edit: of a new route, or of an approved one whose via the editor has changed. */
async function keepDraft({ isNew, lat, via }) {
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
const pressAt = async (p, ll) => {
  const [x, y] = await placeOn(p, ll);
  if (p === page) await p.mouse.click(x, y);
  else await p.touchscreen.tap(x, y);
  await p.waitForTimeout(400);
};
const pointsOn = (p) =>
  p.evaluate(async () => (await window.__src('draw-points'))?.features.length ?? 0);
/** Edit route on the editor's own draft: from its card, or at once for a new route on a phone. */
async function openToEdit(p, lat) {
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
async function openPoints(p) {
  await p.getByRole('button', { name: 'Back to the line' }).tap();
  await p.getByRole('button', { name: 'Show the points' }).first().tap();
  await p.getByRole('button', { name: /^Point 2:/ }).waitFor({ timeout: 5000 });
}
/** Approve on the page's form; the route as it is published then, and its line. */
async function approveOn(p, via) {
  // On a computer the line comes first, the form with Approve after its Next.
  const next = p.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  await p.getByRole('button', { name: 'Approve', exact: true }).press('Enter');
  const routeNow = () => tables.route.find((r) => r.via === via && r.status === 'approved');
  await waitFor(async () => !!routeNow() && !subjectDraft('route', routeNow().id));
  // The drawing ends with it, and the one kept on the device with the drawing.
  await p.getByTestId('draw-toolbar').waitFor({ state: 'detached', timeout: 5000 });
  return { route: routeNow(), line: directionsOf(routeNow()?.id).find((v) => v.shape) };
}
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

// ---- 14. On a phone, the map looked at from the form gives back what was typed
{
  const handset = await open(true, '/studio/', true);
  await handset.getByRole('button', { name: 'New route, terminal or hintuan' }).tap();
  await handset.getByRole('menuitem', { name: /^Route(?! from)/ }).tap();
  await handset.evaluate(
    (c) => {
      window.__map.jumpTo({ center: c, zoom: 14.5 });
    },
    at(0, 0),
  );
  await handset.getByTestId('snap-draw').getByRole('button', { name: 'Draw' }).tap();
  for (const ll of pointsAt(0.0065).slice(0, 3)) await pressAt(handset, ll);
  const form = handset.getByTestId('route-panel');
  const showForm = async () => {
    await handset.getByRole('button', { name: /Done/ }).tap();
    await handset.getByLabel('Via (if applicable)').waitFor({ timeout: 5000 });
  };
  await showForm();
  await handset.getByTestId('save-loop-toggle').check();
  await handset.getByLabel('Ikot name').fill('Typed Ikot');
  await handset.getByLabel('Via (if applicable)').fill('Typed Road');
  await handset.getByLabel('Vehicle').selectOption({ index: 1 });
  const typed = async () =>
    JSON.stringify([
      await handset.getByTestId('save-loop-toggle').isChecked(),
      await handset.getByLabel('Ikot name').inputValue(),
      await handset.getByLabel('Via (if applicable)').inputValue(),
      await handset.getByLabel('Vehicle').inputValue(),
    ]);
  const before = await typed();
  const row = form.getByRole('button', { name: /^Point 2:/ });
  for (const name of [/^Point 2:/, 'Show on route']) {
    await openPoints(handset);
    if (name === 'Show on route') await form.getByRole('button', { name: 'Hide on route' }).tap();
    await form.getByRole('button', { name }).tap();
    await row.waitFor({ state: 'hidden', timeout: 5000 });
    await showForm();
    check(
      `phone: ${name === 'Show on route' ? name : 'a point of the list'} shows the map, and Done brings the form back as it was filled in`,
      (await typed()) === before && before.includes('Typed Road'),
      `${before} then ${await typed()}`,
    );
  }
  // By the keyboard, the row picked goes out of sight with the list: the map has the focus.
  await openPoints(handset);
  await row.press('Enter');
  await row.waitFor({ state: 'hidden', timeout: 5000 });
  await waitFor(async () => handset.getByTestId('point-bar').isVisible());
  const holder = await handset.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  check(
    '  a row picked by the keyboard leaves the focus on the map',
    holder === 'Map',
    `${holder}`,
  );
  await showForm();
  // The next line's form is a new one.
  await form.getByRole('button', { name: 'Back to the line' }).tap();
  await discardDrawing(handset);
  await handset.getByRole('button', { name: 'New route, terminal or hintuan' }).tap();
  await handset.getByRole('menuitem', { name: /^Route(?! from)/ }).tap();
  for (const ll of pointsAt(0.0065).slice(0, 3)) await pressAt(handset, ll);
  await showForm();
  check(
    '  and the next route starts with nothing filled in',
    (await handset.getByLabel('Via (if applicable)').inputValue()) === '' &&
      !(await handset.getByTestId('save-loop-toggle').isChecked()),
  );
  await handset.close();
}

// ---- 15. A read of the draft that fails on coming back to the tab leaves what was typed
// The page's own last: its drawing is left as it is.
for (const isPhone of [true, false]) {
  const lat = 0.0042;
  // The routes drawn before leave the ground, so a press on this one's line meets no other.
  tables.draft = [];
  remove(
    'route',
    tables.route.filter((r) => !publishedRoutes.has(r.id)),
  );
  await approveAll();
  await keepDraft({ isNew: false, lat, via: isPhone ? 'Phone Read Road' : 'Read Road' });
  const editor = isPhone ? await open(true, '/studio/', true) : page;
  await openToEdit(editor, lat);
  if (isPhone) await editor.getByRole('button', { name: /Done/ }).tap();
  else await done();
  const via = editor.getByLabel('Via (if applicable)');
  await via.fill('Typed Road');
  stub.fault = (method, table, url) =>
    method === 'GET' && table === 'draft' && url.search.includes('subject_id=eq');
  const isReadFailed = await comeBackTo(editor, () => stub.fault === null);
  await editor.waitForTimeout(500);
  const kept = await via.inputValue();
  check(
    `${isPhone ? 'phone: ' : ''}a read of the draft that fails on coming back to the tab leaves what was typed, and the form says nothing of it`,
    isReadFailed &&
      kept === 'Typed Road' &&
      !(await editor.locator('body').innerText()).includes('read your draft of this route'),
    `"${kept}"`,
  );
  if (isPhone) await editor.close();
}

await finish('save-edit-test.png');
