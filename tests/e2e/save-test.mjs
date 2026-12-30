// The studio's save flows, signed in, against a stand-in for the database
// (lib/save-studio.mjs): a route's life, from two hintuans and its first save
// to its delete and its redraw. Every save is a draft, and the stand-in
// approves it (approveAll) before the next step, as an editor's Approve
// would. One of four parts, each a CI job of its own; save-ikot-test,
// save-edit-test and save-approve-test are the others.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/save-test.mjs         # against http://localhost:5173
//
// The other suites run signed out, so until 2026-09-29 nothing that writes
// ran under a check (docs/archive/review-2026-09-29.md, section 4). The
// stand-in grew from the one the review drove them with
// (tests/unit/fixtures/fake-supabase.mjs).
//
// What it checks, each against the finding it guards (the review's numbers):
// the pill counts routes (7) and the stop table is read once a load (6); a
// hotspot saved as a draft with its links, nothing written to the approved
// tables; a tap in Snap inside a hintuan's box up to 60 m
// across adding its point at the box's centre, one in Draw or
// in a longer box staying put, and a point dropped in one
// centred only beside a snapped stretch (or, alone, in Snap);
// the map switch — Contributors, Playground and Public, then OSM routes, the
// address, a half-drawn line, the camera and the basemap kept, the keys and clicks
// dead on the other maps; a route saved with its slot (2); the return trip
// from the card's SWITCH, closing the loop: it begins with no point placed, the
// first tap its first point, the outbound shows faintly under it, a click by its
// start's badge ends it on the outbound's start, and the save panel notes how far
// each end falls short, never blocking, and its draft fills the slot; every
// request line short with 500 hintuans
// (4); an edit that rewrites one direction by its id (2), and the camera with
// the cards, the public map's in the studio too (the owner, 2026-09-30); a
// direction's signboards in its draft; the route exported both ways; a delete
// that empties the direction into a slot and a redraw that fills it again
// (3), a refused step of it said (16); no React warnings.
import { readFileSync } from 'node:fs';

import { discardDrawing } from './lib/discard-drawing.mjs';
import { routeFitted } from './lib/framing.mjs';
import { waitFor } from './lib/harness.mjs';
import {
  accountMenuText,
  addReturnTrip,
  holdAnswers,
  pressDelete,
  approveAll,
  approvedWrites,
  backToMap,
  at,
  BACK,
  body,
  box,
  bucket,
  check,
  clickAt,
  closeLoop,
  directionsOf,
  detailsTitle,
  dismissToasts,
  done,
  draftOf,
  drafted,
  drawLine,
  drawnPoints,
  finish,
  go,
  hintuan,
  idle,
  log,
  metresBetween,
  openCard,
  OUT,
  P1,
  P2,
  page,
  pointsShown,
  px,
  R,
  said,
  saveButton,
  since,
  stub,
  tables,
  TAP_HINTUANS,
  URL_LIMIT,
  writesSince,
} from './lib/save-studio.mjs';
import { endValue } from './lib/route-ends.mjs';

// ---- 1. The load: the account menu's counts and the reads
const loadReads = [...log];
const listReads = loadReads.filter(
  (w) => w.method === 'GET' && w.table === 'route_variant' && /route:route/.test(w.query),
).length;
// The hotspot list's own read (select=*); the Public map and Drafts read their few columns apart.
const hotspotReads = loadReads.filter(
  (w) => w.method === 'GET' && w.table === 'stop' && /select=\*/.test(w.query),
).length;
check(
  'the stop table is read once for each read of the direction list, not twice (6)',
  hotspotReads > 0 && hotspotReads <= listReads,
  `${hotspotReads} stop read(s), ${listReads} list read(s)`,
);
const routesToday = tables.route.length;
const menuAtLoad = await accountMenuText();
check(
  'the account menu counts routes, not directions (7)',
  menuAtLoad.includes(`${routesToday} routes`),
  `want "${routesToday} routes"; ${menuAtLoad.match(/\d+ routes?/)?.[0]}`,
);

// ---- 2. Two hintuans, traced and saved as drafts
const hotspotDraftNamed = (name) =>
  tables.draft.find((d) => d.kind === 'hotspot' && d.payload.stop.name === name);
let w = await hintuan(P1, 'Stand-in Head');
const headDraft = hotspotDraftNamed('Stand-in Head');
check(
  'a hintuan traced and saved is one draft of a new hotspot, and no approved row',
  !!headDraft &&
    headDraft.is_new === true &&
    w.filter((x) => x.method === 'POST' && x.table === 'rpc/claim_draft').length === 1 &&
    approvedWrites(w).length === 0,
  said(w),
);
check(
  '  its draft lists its links: none, where no line passes',
  Array.isArray(headDraft?.payload.links) && headDraft.payload.links.length === 0,
  JSON.stringify(headDraft?.payload.links),
);
await hintuan(P2, 'Stand-in Tail');
check('a second one', !!hotspotDraftNamed('Stand-in Tail'));
await approveAll();
const head = tables.stop.find((s) => s.name === 'Stand-in Head');
const tail = tables.stop.find((s) => s.name === 'Stand-in Tail');
check(
  '  approved, both are places on the map, under the ids their drafts held',
  head?.id === headDraft?.subject_id && !!tail,
);

// ---- 2a. A tap in Snap inside a hintuan's box adds its point at the box's centre, for a box up
// to 60 m across (MAX_CENTRED_M, tap-point.ts); in a longer box it stays put, and in Draw it stays
// where it landed. A point dragged into such a box and dropped goes to its centre when a stretch
// beside it is snapped, or, a line's only point, in Snap; beside straight stretches it stays put.
// The stand-in's router finds no road, so every stretch here is straight.
{
  const ringOf = (row) => row.area.coordinates[0].slice(0, -1);
  /** A box's area centroid: the studio's boxCentre for a convex box. */
  const centreOf = (ring) => {
    const [ox, oy] = ring[0];
    let a = 0,
      cx = 0,
      cy = 0;
    for (const [i, [x1, y1]] of ring.entries()) {
      const [x2, y2] = ring[(i + 1) % ring.length];
      const f = (x1 - ox) * (y2 - oy) - (x2 - ox) * (y1 - oy);
      a += f;
      cx += (x1 - ox + x2 - ox) * f;
      cy += (y1 - oy + y2 - oy) * f;
    }
    return [ox + cx / (3 * a), oy + cy / (3 * a)];
  };
  /** The longer side of a box's bounding box, in metres, as tap-point.ts measures it. */
  const acrossOf = (ring) => {
    const xs = ring.map((c) => c[0]);
    const ys = ring.map((c) => c[1]);
    const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return Math.max(
      metresBetween([w, (s + n) / 2], [e, (s + n) / 2]),
      metresBetween([w, s], [w, n]),
    );
  };
  // The stand-in's two hintuans of about 40 m (TAP_HINTUANS), never today's map, each tapped
  // halfway from its centre to its first corner, some 14 m off the centre.
  const [first, second] = TAP_HINTUANS.map((row) => {
    const ring = ringOf(row);
    const centre = centreOf(ring);
    const tap = [(centre[0] + ring[0][0]) / 2, (centre[1] + ring[0][1]) / 2];
    return { name: row.name, centre, tap, across: acrossOf(ring) };
  });
  /**
   * At street level on `name`'s box, once its fill is drawn under the tap (the reload took the
   * map's layers away), then the tap. A box not drawn in time ends the suite, naming it.
   */
  const tapIn = async (ll, name) => {
    await go(ll, 18);
    await page
      .waitForFunction(
        (ll) => {
          const p = window.__map.project(ll);
          return window.__map.queryRenderedFeatures([p.x, p.y], { layers: ['saved-stops-fill'] })
            .length;
        },
        ll,
        { timeout: 10000 },
      )
      .catch(() => {
        throw new Error(`2a: ${name}'s box was not drawn under the tap within 10 s`);
      });
    await clickAt(ll, 300);
  };
  await go(first.tap, 18);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  await tapIn(first.tap, first.name);
  let placed = await drawnPoints();
  check(
    'a tap inside a hintuan, in Snap, adds its point at the box centre, not where it landed',
    placed.length === 1 &&
      metresBetween(placed[0], first.centre) < 0.1 &&
      metresBetween(first.tap, first.centre) > 5,
    `${first.name}, ${first.across.toFixed(0)} m: ${placed.length} point(s), ${placed[0] ? metresBetween(placed[0], first.centre).toFixed(2) : '?'} m from its centre`,
  );
  await page.getByTestId('snap-draw').getByRole('button', { name: 'Draw' }).click();
  await tapIn(second.tap, second.name);
  placed = await drawnPoints();
  const line = ((await page.evaluate(() => window.__src('draw-line')))?.features ?? []).find(
    (f) => f.properties.index === 0,
  )?.geometry.coordinates;
  check(
    '  in Draw, a tap inside a hintuan stays where it landed, the line going to the tap',
    placed.length === 2 &&
      metresBetween(placed[1], second.tap) < 1 &&
      metresBetween(placed[1], second.centre) > 5 &&
      !!line &&
      metresBetween(line.at(-1), second.tap) < 1,
    `${second.name}, ${second.across.toFixed(0)} m: ${placed[1] ? `${metresBetween(placed[1], second.tap).toFixed(2)} m from the tap, ${metresBetween(placed[1], second.centre).toFixed(2)} m from its centre` : 'no point'}`,
  );
  // The suite's own hintuan, about 86 m across, is past the limit: a tap there stays.
  const inLong = [P1[0] + R * 0.6, P1[1] - R * 0.5];
  await tapIn(inLong, 'Stand-in Head');
  placed = await drawnPoints();
  check(
    '  a tap inside a box over 60 m across stays where it landed',
    placed.length === 3 && metresBetween(placed[2], inLong) < 1 && acrossOf(ringOf(head)) > 60,
    `${placed.length} point(s), ${placed[2] ? metresBetween(placed[2], inLong).toFixed(2) : '?'} m from the tap, the box ${acrossOf(ringOf(head)).toFixed(0)} m`,
  );
  /**
   * Point `i`, dragged by mouse from where the map draws it (`from`) to `to`, and let go: where it
   * was while held, and the points once dropped.
   */
  const dragPoint = async (i, from, to) => {
    const [fromX, fromY] = await px(from);
    const [toX, toY] = await px(to);
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++)
      await page.mouse.move(fromX + ((toX - fromX) * k) / 8, fromY + ((toY - fromY) * k) / 8);
    // The map source takes the last move a frame or so later: read it once there, or after 1 s.
    let held = (await drawnPoints())[i];
    for (let k = 0; k < 20 && !(held && metresBetween(held, to) < 2); k++) {
      await page.waitForTimeout(50);
      held = (await drawnPoints())[i];
    }
    await page.mouse.up();
    await page.waitForTimeout(300);
    return { held, placed: await drawnPoints() };
  };
  // While dragged a point follows the pointer. The line's last point, added in Draw some 80 m
  // north of halfway between the two hintuans, clear of both and of the line: the stretch from the
  // second to the long box runs through halfway, and a tap there inserts its point on that stretch
  // instead. With Snap picked again it is dragged to where the first hintuan was tapped and, its
  // one stretch straight, stays where it is let go: a drop follows its stretches, not the toolbar.
  const beside = [
    (first.centre[0] + second.centre[0]) / 2,
    (first.centre[1] + second.centre[1]) / 2 + 0.0007,
  ];
  await go(beside, 17);
  await page.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 3000 });
  await clickAt(beside, 300);
  const added = (await drawnPoints())[3];
  await page.getByTestId('snap-draw').getByRole('button', { name: 'Snap' }).click();
  const last = await dragPoint(3, added ?? beside, first.tap);
  placed = last.placed;
  check(
    '  a point dragged into a hintuan follows the pointer, and dropped in Snap beside a straight stretch stays there',
    placed.length === 4 &&
      !!added &&
      metresBetween(added, beside) < 1 &&
      !!last.held &&
      metresBetween(last.held, first.tap) < 2 &&
      metresBetween(placed[3], first.tap) < 2 &&
      metresBetween(placed[3], first.centre) > 5,
    `${first.name}: ${placed.length} point(s), the last added ${added ? metresBetween(added, beside).toFixed(2) : '?'} m from its tap, held ${last.held ? metresBetween(last.held, first.tap).toFixed(2) : '?'} m from the pointer, dropped ${placed[3] ? `${metresBetween(placed[3], first.tap).toFixed(2)} m from the pointer, ${metresBetween(placed[3], first.centre).toFixed(2)} m from its centre` : 'nowhere'}`,
  );
  await discardDrawing(page);
  await page.waitForTimeout(300);
  // A new line's only point has no stretch to go by, so the toolbar decides: in Snap, as a new
  // route opens, it is dropped at the box's centre, as a Snap tap there would add it.
  await go(beside, 17);
  await page.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 3000 });
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  await clickAt(beside, 300);
  const only = (await drawnPoints())[0];
  const alone = await dragPoint(0, only ?? beside, first.tap);
  check(
    "  a line's only point, in Snap, dragged into a hintuan and dropped goes to the box centre",
    alone.placed.length === 1 &&
      !!only &&
      metresBetween(only, beside) < 1 &&
      !!alone.held &&
      metresBetween(alone.held, first.tap) < 2 &&
      metresBetween(alone.placed[0], first.centre) < 0.1,
    `${first.name}: ${alone.placed.length} point(s), held ${alone.held ? metresBetween(alone.held, first.tap).toFixed(2) : '?'} m from the pointer, dropped ${alone.placed[0] ? metresBetween(alone.placed[0], first.centre).toFixed(2) : '?'} m from its centre`,
  );
  await discardDrawing(page);
  await page.waitForTimeout(300);
}

// ---- 2b. The map switch: a half-drawn line, the camera and the basemap survive it
{
  const camera = () =>
    page.evaluate(() => {
      const m = window.__map;
      return { c: m.getCenter().toArray(), z: m.getZoom(), b: m.getBearing(), p: m.getPitch() };
    });
  const sameCamera = (a, b) =>
    a.c[0] === b.c[0] && a.c[1] === b.c[1] && a.z === b.z && a.b === b.b && a.p === b.p;
  const mapOf = () => new URL(page.url()).searchParams.get('map');

  // The Map design card's Close, clicked: nothing may stand over it.
  const closeMapStyle = (sheet) => sheet.getByRole('button', { name: 'Close' }).click();
  const basemapPicked = async () => {
    await page.getByRole('button', { name: 'Map design' }).click();
    const dialog = page.getByRole('dialog');
    const picked = await dialog.locator('button[aria-pressed="true"]').innerText();
    await closeMapStyle(dialog);
    await page.waitForTimeout(300);
    return picked.trim();
  };
  // Another basemap than the one it opens on, so that "kept" means something.
  const basemapAtOpen = await basemapPicked();
  await page.getByRole('button', { name: 'Map design' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terrain' }).click();
  await closeMapStyle(page.getByRole('dialog'));
  await page.waitForTimeout(500);
  const basemapBefore = await basemapPicked();
  await go(at(0, 0), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  await clickAt(OUT[0], 300);
  await clickAt(OUT[1], 300);
  await idle();
  const draftBefore = await page.evaluate(() => localStorage.getItem('para.draft.v1'));
  const pointsBefore = await pointsShown();
  const cameraBefore = await camera();

  check(
    'the switch always shows Contributors, Playground, Public and OSM routes, the Playground current',
    (await page.locator('[role=radiogroup] label').allInnerTexts())
      .map((t) => t.trim())
      .join('|') === 'Contributors|Playground|Public|OSM routes' &&
      (await page.getByRole('radio', { name: 'Playground' }).isChecked()) &&
      pointsBefore === 2,
  );
  check(
    '  and the current one is marked by more than colour: a pill of its own in semibold, no check',
    await page.evaluate(() => {
      const labels = [...document.querySelectorAll('[role=radiogroup] label')];
      const filled = (l) => getComputedStyle(l).backgroundColor !== 'rgba(0, 0, 0, 0)';
      const current = labels.filter((l) => l.querySelector('input:checked'));
      return (
        current.length === 1 &&
        filled(current[0]) &&
        labels.filter(filled).length === 1 &&
        getComputedStyle(current[0]).fontWeight === '600' &&
        labels.filter((l) => getComputedStyle(l).fontWeight === '600').length === 1 &&
        labels.every((l) => l.querySelectorAll('svg').length === 0)
      );
    }),
  );

  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Playground' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  check(
    'an arrow key moves to the Public map: the address says so and says it plainly',
    mapOf() === 'public' &&
      (await page.getByRole('radio', { name: 'Public' }).isChecked()) &&
      (await page.getByRole('region', { name: 'Published public view' }).isVisible()),
    page.url(),
  );
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  check(
    '  the keyboard cannot reach the map there to pan it',
    await page.evaluate(() => !document.activeElement?.closest('.maplibregl-map')),
  );
  await page.getByRole('radio', { name: 'Public' }).focus();
  await page.keyboard.press('Control+z');
  // Over the map beside the placeholder's card, where a click would add a point.
  await page.mouse.click(box.x + 40, box.y + box.height - 60);
  await page.waitForTimeout(400);
  check(
    '  the drawing tools are out of reach there: no Done, and keys and clicks leave the line alone',
    (await page.evaluate(() => localStorage.getItem('para.draft.v1'))) === draftBefore &&
      !(await page.getByRole('button', { name: /Done/ }).isVisible()),
  );
  check('  the camera is as it was', sameCamera(cameraBefore, await camera()));

  await page.locator('label', { hasText: 'Contributors' }).click();
  await page.waitForTimeout(300);
  check(
    'the Contributors map says what will be there, and invents nothing',
    mapOf() === 'contributors' &&
      (await page.getByRole('heading', { name: 'Contributors map' }).isVisible()) &&
      /None are shown yet/.test(await body()),
  );
  await page.getByRole('button', { name: 'Back to the Playground' }).click();
  await page.waitForTimeout(500);
  check(
    'back in the Playground the half-drawn line is as it was, with its camera',
    mapOf() === 'playground' &&
      (await page.evaluate(() => localStorage.getItem('para.draft.v1'))) === draftBefore &&
      (await pointsShown()) === pointsBefore &&
      sameCamera(cameraBefore, await camera()) &&
      (await page
        .getByRole('radio', { name: 'Playground' })
        .evaluate((e) => e === document.activeElement)),
    `${pointsBefore} points`,
  );

  check(
    '  and the basemap picked before is still the one picked',
    (await basemapPicked()) === basemapBefore && basemapBefore === 'Terrain',
    basemapBefore,
  );
  await page.goBack();
  await page.waitForTimeout(300);
  check(
    'Back follows the address: the Contributors map again',
    mapOf() === 'contributors' &&
      (await page.getByRole('radio', { name: 'Contributors' }).isChecked()),
  );
  await page.goForward();
  await page.waitForTimeout(300);
  await discardDrawing(page);
  await page.waitForTimeout(300);
  check(
    '  the line can still be discarded after the visits',
    (await page.evaluate(() => localStorage.getItem('para.draft.v1'))) === null,
  );

  // Back to the basemap it opened on for the rest of the run. Terrain's 3D ground costs a
  // headless browser's software rendering about a second a frame, so every map update after
  // it stalls the page, and on a slower runner the signboard and delete steps below would miss
  // their waits.
  await page.getByRole('button', { name: 'Map design' }).click();
  const menu = page.getByTestId('basemap-menu');
  await menu.getByRole('button', { name: basemapAtOpen, exact: true }).click();
  await closeMapStyle(menu);
  await page.waitForTimeout(300);
  const basemapAfter = await basemapPicked();
  check(
    '  then the basemap it opened on again, flat, for the steps after',
    basemapAfter === basemapAtOpen &&
      basemapAtOpen !== 'Terrain' &&
      (await page.evaluate(() => !window.__map.getTerrain())),
    `${basemapAtOpen} → ${basemapAfter}`,
  );
}

// ---- 2c. The map's ⓘ: at the map's bottom left, opening Map data sources
{
  check(
    'the top bar has no Drafts button: Drafts stands on the map, beside New',
    (await page
      .getByTestId('studio-top-bar')
      .getByRole('button', { name: /^Drafts/ })
      .count()) === 0 &&
      (await page
        .locator('[data-map-box]')
        .getByRole('button', { name: /^Drafts/ })
        .count()) === 1,
  );

  const info = page.getByRole('button', { name: 'Map data sources' });
  const sheet = page.getByRole('dialog', { name: 'Map data sources' });
  const infoBox = await info.boundingBox();
  const mapBox = await page.locator('[data-map-box]').boundingBox();
  const scaleBox = await page.locator('.maplibregl-ctrl-scale').boundingBox();
  check(
    "the studio's ⓘ sits at the map's bottom left, 12 in, 32 across, MapLibre's corner credits gone",
    !!infoBox &&
      !!mapBox &&
      Math.abs(infoBox.x - mapBox.x - 12) < 1 &&
      Math.abs(infoBox.width - 32) < 1 &&
      Math.abs(mapBox.y + mapBox.height - (infoBox.y + infoBox.height) - 12) < 1 &&
      !(await page.locator('.maplibregl-ctrl-attrib').isVisible()),
    JSON.stringify({ infoBox, mapBox }),
  );
  check(
    '  the scale steps to its right: both are read',
    !!infoBox && !!scaleBox && scaleBox.x >= infoBox.x + infoBox.width,
    JSON.stringify(scaleBox),
  );
  await info.click();
  await sheet.waitFor();
  check(
    '  it opens Map data sources over the studio, the map and the switch out of reach under it',
    (await page.evaluate(() => !!document.querySelector('[data-map-box]')?.closest('[inert]'))) &&
      (await page.evaluate(
        () => !!document.querySelector('[role=radiogroup]')?.closest('[inert]'),
      )),
  );
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  check(
    '  Escape closes it, focus back on the ⓘ, the map live again',
    (await page.evaluate(
      () => document.activeElement?.getAttribute('aria-label') === 'Map data sources',
    )) &&
      !(await page.evaluate(() => !!document.querySelector('[data-map-box]')?.closest('[inert]'))),
  );
}

// ---- 2d. Settings, from the account menu: kept on this device as they are made
{
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const openSettings = async () => {
    await page.getByRole('button', { name: /^Account, / }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
    await settings.waitFor();
  };
  const vehicle = settings.getByRole('combobox', { name: 'Vehicle for new routes' });
  const stored = () =>
    page.evaluate(() => localStorage.getItem('para.studio.drawing-defaults.v1') ?? '');
  await openSettings();
  await settings.getByText('Straight line').click();
  await vehicle.selectOption({ label: 'Bus' });
  check(
    'Settings keeps how a new route begins on this device as it is chosen, and says so',
    (await settings.getByText('Saved on this device').isVisible()) &&
      (await stored()) === JSON.stringify({ line: 'straight', mode: 'bus' }),
    await stored(),
  );
  await page.keyboard.press('Escape');
  await settings.waitFor({ state: 'detached' });
  check(
    '  Escape closes it, focus back on the account button',
    await page
      .getByRole('button', { name: /^Account, / })
      .evaluate((el) => el === document.activeElement),
  );
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  const newPanel = page.getByTestId('sidebar');
  await newPanel.waitFor();
  const beginsInDraw = await page
    .getByRole('button', { name: 'Draw', exact: true })
    .getAttribute('aria-pressed');
  // Nothing on it to lose: Close asks nothing.
  await newPanel.getByRole('button', { name: 'Close', exact: true }).click();
  await newPanel.waitFor({ state: 'detached' });
  await drawLine(OUT.slice(0, 2));
  check(
    '  the next new route begins in Draw, with nothing on it to lose, and as a bus',
    beginsInDraw === 'true' && (await page.getByLabel('Vehicle').inputValue()) === 'bus',
  );
  await discardDrawing(page);
  await newPanel.waitFor({ state: 'detached' });
  await openSettings();
  await settings.getByText('Follow streets').click();
  await vehicle.selectOption({ label: 'Jeep' });
  const labels = (within) => within.getByRole('switch', { name: 'Location Labels' });
  const stateOf = (within) => labels(within).getAttribute('aria-checked');
  const labelsAtFirst = await stateOf(settings);
  await labels(settings).click();
  await page.keyboard.press('Escape');
  await settings.waitFor({ state: 'detached' });
  const card = page.getByTestId('basemap-menu');
  await page.getByRole('button', { name: 'Map design' }).click();
  await card.waitFor();
  const labelsOnCard = await stateOf(card);
  await labels(card).click();
  await page.getByRole('button', { name: 'Map design' }).click();
  await card.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    window.arrivals = [];
    document.addEventListener('transitionrun', ({ target, pseudoElement }) => {
      if (target.matches?.('dialog')) window.arrivals.push(pseudoElement || 'window');
    });
  });
  // Two frames on, a window that arrives has begun to.
  const arrivals = () =>
    page.evaluate(async () => {
      for (let n = 0; n < 2; n++) await new Promise(requestAnimationFrame);
      return window.arrivals.splice(0).sort().join(', ');
    });
  await openSettings();
  const settingsArrival = await arrivals();
  check(
    "Location Labels switched in Settings is switched on the Map design card, and the card's in Settings",
    labelsOnCard !== labelsAtFirst && (await stateOf(settings)) === labelsAtFirst,
    `${labelsAtFirst}, then ${labelsOnCard}, then ${await stateOf(settings)}`,
  );
  await settings.getByRole('button', { name: 'Change', exact: true }).click();
  const password = page.getByRole('dialog', { name: 'Change password' });
  await password.waitFor();
  const passwordArrival = await arrivals();
  check(
    'Settings arrives with motion, the page behind dimming; Change password takes its place standing still',
    settingsArrival.includes('window') &&
      settingsArrival.includes('::backdrop') &&
      passwordArrival === '',
    `Settings: ${settingsArrival}; Change password: ${passwordArrival || 'none'}`,
  );
  await page.keyboard.press('Escape');
  await password.waitFor({ state: 'detached' });
}

// ---- 3a. On a computer, the route's form floats over the map's left while the line is drawn
{
  await go(at(0, 0), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(300);
  const panel = page.getByTestId('sidebar');
  const next = panel.getByRole('button', { name: 'Next: details' });
  check(
    "the route's form is over the map from the first click, named by its heading",
    (await panel.isVisible()) && (await page.getByRole('form', { name: 'New route' }).isVisible()),
  );
  const [side, bar, mapUnder] = await Promise.all([
    panel.boundingBox(),
    page.getByTestId('studio-top-bar').boundingBox(),
    page.locator('[data-map-box]').boundingBox(),
  ]);
  check(
    '  it floats under the Studio bar, 384 px wide and 16 in, over a map as wide as the window',
    !!side &&
      !!bar &&
      !!mapUnder &&
      side.x === 16 &&
      Math.round(side.width) === 384 &&
      side.y > bar.y + bar.height &&
      mapUnder.x === 0 &&
      mapUnder.width === 1280,
    JSON.stringify({ side, bar, mapUnder }),
  );
  check(
    '  the map under it is live, and Done waits for a line in the toolbar',
    !(await page.locator('[data-map-box]').evaluate((e) => e.inert)) &&
      (await page.getByRole('button', { name: 'Done' }).isDisabled()),
  );
  check(
    '  with nothing drawn there is nothing to go on with: no Next, and no Discard',
    (await next.count()) === 0 &&
      (await panel.getByRole('button', { name: 'Discard' }).count()) === 0,
  );
  await clickAt(OUT[0], 300);
  check(
    '  one point is no line yet: A has the place it stands at, and B none',
    (await endValue(page, 'save-head')) !== '' && (await endValue(page, 'save-tail')) === '',
    await endValue(page, 'save-tail'),
  );
  check(
    '  Next waits for a line, and says so',
    (await next.isDisabled()) &&
      /Add at least 2 points/.test((await next.getAttribute('title')) ?? ''),
  );
  for (const p of OUT.slice(1)) await clickAt(p, 300);
  await idle();
  await page.waitForTimeout(300);
  check(
    '  as the line reaches its places, both ends show at once',
    (await endValue(page, 'save-head')) !== '' &&
      (await endValue(page, 'save-tail')) !== '' &&
      (await next.isEnabled()),
    await endValue(page, 'save-head'),
  );
  const facts = await panel.getByTestId('draw-facts').innerText();
  check(
    '  under them the line in numbers: how long, how many points, how much is straight',
    /^Distance\s+[\d.]+ k?m\s+Points\s+3\s+Straight\s+(None|[\d.]+ k?m)$/.test(facts.trim()),
    facts,
  );
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(300);
  const step = {
    isFocusIn: await panel.evaluate((e) => e.contains(document.activeElement)),
    isForm: await page.getByRole('form', { name: 'Route details' }).isVisible(),
    isStripShown: await page.getByTestId('draw-toolbar').isVisible(),
    points: await pointsShown(),
  };
  check(
    "  Done goes on to the route's details, in the same form: the line kept, the strip away",
    step.isFocusIn && step.isForm && !step.isStripShown && step.points === OUT.length,
    JSON.stringify(step),
  );
  check(
    '  its pill says a new route is Not saved',
    (await page.getByTestId('route-status').innerText()).includes('Not saved'),
  );
  await backToMap();
  check(
    '  Back to the line: its points again, and the strip with Move picked',
    (await next.isVisible()) &&
      (await page.getByRole('button', { name: 'Move' }).getAttribute('aria-pressed')) === 'true' &&
      (await pointsShown()) === OUT.length,
  );
  const [panelBox, infoBesideBox] = await Promise.all([
    panel.boundingBox(),
    page.getByRole('button', { name: 'Map data sources' }).boundingBox(),
  ]);
  check(
    "  the map's ⓘ stays clear of the form",
    !!infoBesideBox && !!panelBox && infoBesideBox.x >= panelBox.x + panelBox.width,
    JSON.stringify({ infoBesideBox, panelBox }),
  );
  // Folded, the map has its room back; the tab at its edge brings it out again.
  await panel.getByRole('button', { name: 'Fold the panel away' }).click();
  const isAway = !(await next.isVisible());
  await panel.getByRole('button', { name: 'Show the panel' }).click();
  check(
    '  its tab folds it away and brings it back',
    isAway && (await next.isVisible()) && (await pointsShown()) === OUT.length,
  );
  // Shift+Tab from the toolbar's first button walks back into the form: it comes before the map in the page.
  await page.getByTestId('draw-toolbar').getByRole('button', { name: 'Move' }).focus();
  let tabs = 0;
  while (tabs < 40 && !(await panel.evaluate((e) => e.contains(document.activeElement)))) {
    await page.keyboard.press('Shift+Tab');
    tabs += 1;
  }
  check(
    '  Shift+Tab from the toolbar reaches the form',
    await panel.evaluate((e) => e.contains(document.activeElement)),
    `${tabs} tabs`,
  );
  await page.setViewportSize({ width: 900, height: 800 });
  await page.waitForTimeout(300);
  const narrower = await panel.boundingBox();
  check(
    '  narrower than a computer, the form stays, 320 px wide',
    !!narrower && Math.round(narrower.width) === 320 && (await next.isVisible()),
    JSON.stringify(narrower),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  await discardDrawing(page);
  await page.waitForTimeout(300);
  check('  Close and Discard take the form away with the line', !(await panel.isVisible()));

  // Close, over the points: it asks before it loses a line, and ends the drawing.
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(300);
  const close = panel.getByRole('button', { name: 'Close', exact: true });
  await clickAt(OUT[0], 300);
  await clickAt(OUT[1], 300);
  const question = page.getByTestId('leave-dialog');
  await panel.getByRole('button', { name: /^Point 2:/ }).click();
  await close.click();
  const asked = await question.innerText({ timeout: 5000 });
  for (const key of ['Delete', 'Control+z', 'Control+z']) await page.keyboard.press(key);
  await page.waitForTimeout(300);
  check('  no key edits the line behind the question', (await pointsShown()) === 2);
  // On the question's words, not its buttons, which Space presses.
  await question.locator('h2').evaluate((title) => {
    title.dispatchEvent(new window.KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
  });
  const cursor = await page.evaluate(() => window.__map.getCanvas().style.cursor);
  check('  nor does Space start a pan of the map there', cursor !== 'grab', cursor);
  await question.getByRole('button', { name: 'Keep drawing' }).click();
  await page.waitForTimeout(300);
  check(
    '  Close with a line asks "Discard this route?"; Keep drawing keeps the line and the form',
    /^Discard this route\?/.test(asked) && (await panel.isVisible()) && (await pointsShown()) === 2,
    asked,
  );
  // The card's own buttons go with it: the focus goes back to the row, or with it gone to the map.
  const card = page.getByTestId('point-bar');
  const row = panel.getByRole('button', { name: /^Point 2:/ });
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el?.getAttribute('aria-label') ?? el?.tagName ?? '';
    });
  await card.getByRole('button', { name: 'Close' }).press('Enter');
  await card.waitFor({ state: 'detached', timeout: 5000 });
  const afterClose = await focused();
  await row.press('Enter');
  await card.getByRole('button', { name: /^Delete this point/ }).press('Enter');
  await card.waitFor({ state: 'detached', timeout: 5000 });
  const afterDelete = await focused();
  check(
    "  the card's Close gives the focus back to the point's row, and its Delete to the map",
    /^Point 2:/.test(afterClose) && afterDelete === 'Map' && (await pointsShown()) === 1,
    `${afterClose}, then ${afterDelete}`,
  );

  // Done's keys from inside the card: the card goes, and the panel's next step keeps the focus.
  await clickAt(OUT[1], 300);
  await row.press('Enter');
  await card.getByRole('button', { name: 'Close' }).focus();
  await page.keyboard.press('Control+Enter');
  await card.waitFor({ state: 'detached', timeout: 5000 });
  await page.waitForTimeout(200);
  const inForm = await page.evaluate(() => document.activeElement?.closest('form')?.dataset.testid);
  const isOnRow = /^Point 2:/.test(await focused());
  check(
    "  Ctrl+Enter from inside the card ends on the panel's next step, not on the point's row",
    inForm === 'route-panel' && !isOnRow,
    await focused(),
  );
  await backToMap();

  // The Map design card open over the map, which stays drawn on: its keys are its own.
  await row.press('Enter');
  await card.waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Map design' }).click();
  const styles = page.getByTestId('basemap-menu');
  await styles.waitFor({ timeout: 5000 });
  // Counted after each key: Ctrl+Z would put back the point Delete took.
  const countsAfter = [];
  for (const key of ['Delete', 'Control+z']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    countsAfter.push(await pointsShown());
  }
  check(
    '  no key edits the line behind the Map design card',
    countsAfter.every((count) => count === 2),
    countsAfter.join(', '),
  );
  await styles.getByRole('button', { name: 'Close' }).click();

  await close.click();
  // A phone has the answers in another order: the very button about to be pressed must stay itself.
  const discard = await question.getByRole('button', { name: 'Discard' }).elementHandle();
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: 390, height });
  await page.waitForTimeout(300);
  const narrowed = await discard.innerText();
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(300);
  const widened = await discard.innerText();
  check(
    '  Discard is still Discard as the window narrows to a phone and widens again',
    narrowed === 'Discard' && widened === 'Discard',
    `${narrowed}, ${widened}`,
  );
  await question.getByRole('button', { name: 'Discard', exact: true }).click();
  await page.waitForTimeout(300);
  check('  and Discard ends the drawing', !(await panel.isVisible()));
}

// ---- 3. A route between them, saved with its slot
await drawLine(OUT, async () =>
  check(
    'a new route has no "Close the loop" before its first point, and no outbound under it',
    (await page.getByTestId('close-loop').count()) === 0 &&
      (await page.evaluate(() => window.__src('draw-outbound')))?.features.length === 0,
  ),
);
check(
  'the save panel has the ends guessed from where the line runs',
  (await endValue(page, 'save-head')) !== '' && (await endValue(page, 'save-tail')) !== '',
);
{
  const endMark = page.locator('[data-testid="drawing-end"][data-end="end"]');
  const tick = page.getByTestId('save-loop-toggle');
  const asRoute = await endMark.count();
  await tick.check();
  await page.waitForTimeout(200);
  const asIkot = await endMark.count();
  await tick.uncheck();
  await page.waitForTimeout(200);
  check(
    'ticked as an ikot the line has no B on the map, and unticked it has one again',
    asRoute === 1 && asIkot === 0 && (await endMark.count()) === 1,
    `${asRoute}, ${asIkot}, ${await endMark.count()}`,
  );
}
let n = log.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const routeDraft = tables.draft.find(
  (d) =>
    d.kind === 'route' &&
    d.payload.route.head_stop_id === head?.id &&
    d.payload.route.tail_stop_id === tail?.id,
);
const draftDirections = routeDraft?.payload.directions ?? [];
check(
  'a new route is one draft: the route and two directions, one of them an empty slot',
  !!routeDraft &&
    routeDraft.is_new === true &&
    draftDirections.length === 2 &&
    draftDirections.filter((v) => v.shape === null).length === 1,
  said(w),
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
const drawnDraft = draftDirections.find((v) => v.shape);
check(
  '  the draft holds the overview beside the line, from the same points (0009)',
  !!drawnDraft?.overview &&
    drawnDraft.overview.coordinates.length >= 2 &&
    drawnDraft.overview.coordinates.length <= drawnDraft.shape.coordinates.length &&
    String(drawnDraft.overview.coordinates[0][0]).split('.')[1].length <= 5,
  `${drawnDraft?.overview?.coordinates.length} of ${drawnDraft?.shape?.coordinates.length} points`,
);
check(
  '  the line is linked to the two hintuans it runs between',
  [head?.id, tail?.id].every((id) => drawnDraft?.links.some((l) => l.stop_id === id)),
  JSON.stringify(drawnDraft?.links),
);
const longest = since(n).reduce((a, x) => (x.url.length > a.url.length ? x : a), { url: '' });
check(
  `  no request line over ${URL_LIMIT} characters with ${tables.stop.length} hotspots (4)`,
  longest.url.length <= URL_LIMIT,
  `${longest.url.length}: ${longest.method} ${longest.table}${longest.query.slice(0, 60)}`,
);
check(
  '  the drawing is gone',
  (await page.evaluate(() => localStorage.getItem('para.draft.v1'))) === null,
);
await approveAll();
const outRoute = tables.route.find((r) => r.id === routeDraft?.subject_id);
check(
  '  approved, it is one route row and two directions, one of them an empty slot',
  !!outRoute &&
    directionsOf(outRoute.id).length === 2 &&
    directionsOf(outRoute.id).filter((v) => v.shape === null).length === 1,
);
const outV = outRoute && directionsOf(outRoute.id).find((v) => v.shape);
const menuAfter = await accountMenuText();
check(
  '  the account menu counts one route more (7)',
  menuAfter.includes(`${routesToday + 1} routes`),
  menuAfter.match(/\d+ routes?/)?.[0],
);

// ---- 4. The return trip, into the slot
const outLine = outV?.shape?.coordinates ?? [];
const slotId = directionsOf(outRoute?.id).find((v) => v.shape === null)?.id;
await openCard(OUT[1]);
await addReturnTrip();
await page.waitForTimeout(400);
let drawn = await drawnPoints();
check(
  '"Draw the return trip" on the detail\'s undrawn tab begins the return trip with no point placed',
  drawn.length === 0,
  `${drawn.length} point(s)`,
);
check(
  '  the outbound shows under it: its line, and a ring and a dot at its two ends',
  (await page.evaluate(() => window.__src('draw-outbound')))?.features
    .map((f) => f.properties.role)
    .join() === 'line,start,end',
);
check(
  '  the toolbar has no "Close the loop": a line closes by its first point\'s badge',
  (await closeLoop().count()) === 0,
);
// The first tap is the first point: here about 60 m short of where papunta ended. Two more
// clicks leave the line well short of where papunta began.
const FREE_START = at(0.0035, -0.0003);
await clickAt(FREE_START, 300);
drawn = await drawnPoints();
check(
  "  the editor's first tap is the return trip's first point, wherever it is",
  drawn.length === 1 && metresBetween(drawn[0], FREE_START) < 5,
  `${drawn.length} point(s)`,
);
{
  // Nearing where papunta began, the connect badge shows there: a click would close the loop.
  const [sx, sy] = await px(outLine[0]);
  await page.mouse.move(sx + 6, sy + 6, { steps: 3 });
  await page.waitForTimeout(150);
  const near = await page.getByTestId('connect-hint').count();
  await page.mouse.move(sx + 80, sy + 80, { steps: 3 });
  check(
    "  nearing the outbound's start shows the connect badge, away from it none",
    near === 1 && (await page.getByTestId('connect-hint').count()) === 0,
    `near ${near}`,
  );
}
await clickAt(BACK[1], 300);
await clickAt(at(-0.002, -0.0015), 300);
await done();
const gapNotices = await page.getByTestId('save-loop').allInnerTexts();
check(
  "  Done, with the loop open: the panel notes how far each end is from the other way's",
  gapNotices.length === 2 &&
    /^This line starts \d+ m from where Eastbound ends\.$/.test(gapNotices[0].trim()) &&
    /^This line ends \d+ m from where Eastbound starts\.$/.test(gapNotices[1].trim()),
  gapNotices.join(' | '),
);
await backToMap();
await page.waitForTimeout(300);
// Back on the line it is Move that is picked, whose clicks place nothing: Snap again.
await page.getByRole('button', { name: 'Snap' }).click();
// A click by the connect badge closes the loop, on the outbound line's start exactly.
{
  const [sx, sy] = await px(outLine[0]);
  await page.mouse.move(sx + 4, sy + 4, { steps: 3 });
  await page.mouse.click(sx + 4, sy + 4);
}
await idle();
await page.waitForTimeout(400);
drawn = await drawnPoints();
check(
  "  a click by the badge adds a last point on the outbound line's start (<1 m)",
  drawn.length === 4 && outLine.length > 1 && metresBetween(drawn.at(-1), outLine[0]) < 1,
  `${drawn.length} point(s), ${drawn.length && outLine.length ? metresBetween(drawn.at(-1), outLine[0]).toFixed(2) : '?'} m`,
);
await done();
check(
  "the return trip's details say what they are of",
  (await detailsTitle()) === 'Return trip details',
  await detailsTitle(),
);
{
  const notes = await page.getByTestId('save-loop').allInnerTexts();
  check(
    '  with the loop closed, only the free start is noted, and Save stays open (the save below goes)',
    notes.length === 1 &&
      notes[0].trim().startsWith('This line starts') &&
      (await saveButton().isEnabled()),
    notes.join(' | '),
  );
}
n = log.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const returnDraft = draftOf('route', outRoute?.id);
check(
  '  its draft fills the slot of the same route: no new route, both ways drawn (2)',
  returnDraft?.is_new === false &&
    returnDraft.payload.directions.length === 2 &&
    returnDraft.payload.directions.every((v) => v.shape) &&
    returnDraft.payload.directions.some((v) => v.id === slotId && v.reversed === true) &&
    approvedWrites(w).length === 0,
  said(w),
);
await approveAll();
const backV = directionsOf(outRoute?.id).find((v) => v !== outV);
check(
  '  approved, both directions are drawn, still two rows',
  directionsOf(outRoute?.id).length === 2 && directionsOf(outRoute?.id).every((v) => v.shape),
  `${directionsOf(outRoute?.id).map((v) => (v.shape ? 'drawn' : 'slot'))}`,
);
const backLine = backV?.shape?.coordinates ?? [];
check(
  '  the return begins at its first tap, and ends where papunta began (<1 m)',
  backLine.length > 1 &&
    outLine.length > 1 &&
    metresBetween(backLine[0], FREE_START) < 5 &&
    metresBetween(backLine.at(-1), outLine[0]) < 1,
  backLine.length && outLine.length
    ? `${metresBetween(backLine[0], FREE_START).toFixed(2)} m and ${metresBetween(backLine.at(-1), outLine[0]).toFixed(2)} m`
    : 'no lines',
);

// ---- 5. Edit a direction
const cameraBeforeOpen = await openCard(OUT[1]);
check(
  'a tap on the line opens its card, with Edit route',
  (await page.getByRole('button', { name: 'Edit route' }).count()) === 1,
);
// The camera with the cards, as on the public map: a trip opened by a tap leaves the camera where
// it was (the owner, 2026-11-23: choosing a route never moves the map), and the Overview, pressed,
// takes in its whole route in the room the card leaves.
const cameraAfterOpen = await page.evaluate(() => {
  const m = window.__map;
  const c = m.getCenter();
  return { lng: c.lng, lat: c.lat, zoom: m.getZoom() };
});
const overview = page.getByRole('button', { name: 'Overview' });
const isOverviewOffered = await overview.isVisible();
check(
  '  the camera stays where it was, and the Overview is offered',
  Math.abs(cameraAfterOpen.lng - cameraBeforeOpen.lng) < 1e-6 &&
    Math.abs(cameraAfterOpen.lat - cameraBeforeOpen.lat) < 1e-6 &&
    Math.abs(cameraAfterOpen.zoom - cameraBeforeOpen.zoom) < 0.01 &&
    isOverviewOffered,
  JSON.stringify({ cameraBeforeOpen, cameraAfterOpen, isOverviewOffered }),
);
if (isOverviewOffered) await overview.click();
// On a computer the detail stands in the left panel, beside the map: the whole map is the room.
const openFit = await routeFitted(page, outLine);
check(
  '  the Overview takes in the whole route, in the map beside the detail',
  openFit.ok,
  openFit.why,
);
await page.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) === OUT.length);
check(
  '  Edit route loads its points',
  (await pointsShown()) === OUT.length,
  `${await pointsShown()} points`,
);
// Edit route opens in Move, where a click adds nothing: Snap, to add.
const moveOnEdit = await page
  .getByTestId('snap-draw')
  .getByRole('button', { name: 'Move' })
  .getAttribute('aria-pressed');
check('  Edit route opens in Move', moveOnEdit === 'true', `${moveOnEdit}`);
await page.getByTestId('snap-draw').getByRole('button', { name: 'Snap' }).click();
// Back where the suite measured its ground.
await go(at(0, 0), 15);
await clickAt(at(0.0055, 0.0005), 300);
await waitFor(async () => (await pointsShown()) === OUT.length + 1);
check(
  '  a click past its tail adds a point',
  (await pointsShown()) === OUT.length + 1,
  `${await pointsShown()} points`,
);
await go(OUT[0], 19);
await clickAt([OUT[0][0] - 0.00008, OUT[0][1]], 300);
await waitFor(async () => (await pointsShown()) === OUT.length + 2);
const closedEdit = await drawnPoints();
await done();
check(
  '  closing an edited two-ended line keeps its route type and ends',
  metresBetween(closedEdit[0], closedEdit.at(-1)) < 15 &&
    !(await page.getByTestId('save-loop-toggle').isChecked()) &&
    (await page.getByTestId('save-loop-toggle').isDisabled()) &&
    (await page.getByTestId('save-head').count()) === 1 &&
    (await page.getByTestId('save-tail').count()) === 1 &&
    / to /.test(await detailsTitle()),
);
await backToMap();
await page.keyboard.press('Control+z');
await waitFor(async () => (await pointsShown()) === OUT.length + 1);
await go(at(0, 0), 15);
await done();
check('  the panel says it updates this direction', / to /.test(await detailsTitle()));
n = log.length;
const rowsBefore = tables.route_variant.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const editDraft = draftOf('route', outRoute?.id);
check(
  '  Update is a draft of the route that rewrites that one direction, by its id',
  editDraft?.is_new === false &&
    editDraft.payload.directions.find((v) => v.id === outV?.id)?.control_points.length ===
      OUT.length + 1 &&
    approvedWrites(w).length === 0,
  said(w),
);
check(
  '  no direction added or lost',
  editDraft?.payload.directions.length === 2 && tables.route_variant.length === rowsBefore,
);
await approveAll();

// ---- 5b. Signboards, per direction (0010, the owner's ask of 2026-10-01)
const outRow = () => tables.route_variant.find((v) => v.id === outV?.id);
/** The direction's boards as the route's draft lists them. */
const draftBoards = () =>
  draftOf('route', outRoute?.id)?.payload.directions.find((v) => v.id === outV?.id)?.signboards ??
  [];
const items = () => page.getByTestId('signboard-item');
const upload = (name, text) =>
  page
    .getByTestId('signboard-file')
    .setInputFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
const editor = page.getByTestId('signboard-editor');
/** Edit Route on the outbound, where Add signboard is: its boards wait for the draft's read. */
const openSignboards = async () => {
  await openCard(OUT[1]);
  await page.getByRole('button', { name: 'Edit route' }).click();
  await done();
  await waitFor(async () => (await editor.count()) === 1);
};
const exitEdit = async () => {
  await discardDrawing(page);
};
/**
 * Out of Edit Route and back on the outbound's detail: a tap on its line opens the detail, the
 * editor's own draft of the route (the boards') included, to read before Edit Route edits it.
 */
const backToDetail = async () => {
  await exitEdit();
  await openCard(OUT[1]);
  await page.getByTestId('route-line-detail').waitFor({ timeout: 10000 });
};
await openSignboards();
check(
  'Edit Route has a Signboard for the direction it edits, Papunta, and no card beside it',
  (await editor.count()) === 1 &&
    /Signboard · Papunta/.test(await editor.innerText()) &&
    (await items().count()) === 0 &&
    (await page.getByTestId('route-line-detail').count()) === 0,
);
n = log.length;
await upload(
  'evil.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 40" onload="alert(1)"><script>alert(2)</script><rect width="98" height="40" fill="#111"/><a href="https://example.com"><text>X</text></a></svg>',
);
await waitFor(async () => (await items().count()) === 1);
const firstBoard = draftBoards()[0];
const stored = bucket.get(firstBoard) ?? '';
check(
  '  an upload lands in the bucket cleaned: no script, no handler, no link out',
  /^[0-9a-f-]{36}\.svg$/.test(firstBoard ?? '') &&
    stored.includes('<rect width="98" height="40" fill="#111"/>') &&
    !/script|onload|alert|example\.com/.test(stored),
  stored.slice(0, 160),
);
check(
  "  and is listed in the route's draft, file first and then the draft; the approved row untouched",
  (await items().count()) === 1 &&
    since(n).findIndex((x) => x.table === 'storage') <
      since(n).findIndex((x) => x.method === 'POST' && x.table === 'rpc/claim_draft') &&
    outRow()?.signboards.length === 0 &&
    approvedWrites(writesSince(n)).length === 0,
  said(since(n)),
);
await backToDetail();
check(
  '  out of Edit Route, the detail shows only what is approved: no board yet',
  (await page.getByTestId('trip-signboard').count()) === 0,
);
// Approved, the detail shows the board as commuters will see it.
await approveAll();
await openCard(OUT[1]);
await waitFor(async () => (await page.getByTestId('trip-signboard').count()) === 1);
check(
  '  approved, the detail shows it as commuters will',
  (await page.getByTestId('trip-signboard').count()) === 1 &&
    /\/storage\/v1\/object\/public\/signboards\//.test(
      (await page.getByTestId('trip-signboard').getAttribute('src')) ?? '',
    ),
);
await page.getByRole('button', { name: 'Edit route' }).click();
await done();
await waitFor(async () => (await items().count()) === 1);
await upload(
  'second.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 40"><rect width="98" height="40" fill="#222"/></svg>',
);
await waitFor(async () => (await items().count()) === 2);
const second = draftBoards()[1];
await page.getByRole('button', { name: 'Move signboard 2 earlier' }).click();
await waitFor(async () => draftBoards()[0] === second);
check(
  '  a second goes last, and ‹ moves it first',
  draftBoards().join() === [second, firstBoard].join(),
  JSON.stringify(draftBoards()),
);
n = log.length;
await upload('note.svg', 'just words, not a drawing');
await waitFor(
  async () => (await page.getByRole('alert').filter({ hasText: 'note.svg' }).count()) === 1,
);
// The list read again after the move above may land after the refusal: it
// must leave the words where they are (a GitHub runner, 2026-10-01).
await page.waitForTimeout(800);
check(
  '  a file that is not an SVG is refused in words, and nothing is sent',
  (await page.getByRole('alert').filter({ hasText: 'note.svg' }).count()) === 1 &&
    writesSince(n).length === 0 &&
    !since(n).some((x) => x.table === 'storage'),
  said(since(n)),
);
await page.getByRole('button', { name: 'Remove signboard 1' }).click();
await waitFor(async () => (await items().count()) === 1);
check(
  "  ✕ takes it off the draft's list; its file stays, as the approved map may still list it",
  draftBoards().join() === firstBoard && bucket.has(second),
  JSON.stringify(draftBoards()),
);
await page.getByRole('button', { name: 'Remove signboard 1' }).click();
await waitFor(async () => (await items().count()) === 0);
const leftInDraft = draftBoards().length;
await backToDetail();
await waitFor(async () => (await page.getByTestId('trip-signboard').count()) === 1);
check(
  '  and the last one leaves none in the draft; the detail keeps the approved board until approval',
  leftInDraft === 0 && (await page.getByTestId('trip-signboard').count()) === 1,
  `${leftInDraft} in the draft; ${await page.getByTestId('trip-signboard').count()} board(s) on the detail`,
);
await page.getByRole('button', { name: 'Edit route' }).click();
await done();
await waitFor(async () => (await editor.count()) === 1);

// Removing the last two boards: a list of directions read meanwhile and answering late (held
// here, if one goes out) must never bring a removed board back into Edit Route.
await upload(
  'third.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 40"><rect width="98" height="40" fill="#333"/></svg>',
);
await waitFor(async () => (await items().count()) === 1);
await upload(
  'fourth.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 40"><rect width="98" height="40" fill="#444"/></svg>',
);
await waitFor(async () => (await items().count()) === 2);
let isListHeld = false;
const releaseList = holdAnswers((method, table, u) => {
  const isListRead =
    method === 'GET' &&
    table === 'route_variant' &&
    (u.searchParams.get('select') ?? '').startsWith('id,route_id,direction_name');
  if (isListHeld || !isListRead) return false;
  isListHeld = true;
  return true;
});
await page.getByRole('button', { name: 'Remove signboard 1' }).click();
await waitFor(async () => (await items().count()) === 1);
await page.getByRole('button', { name: 'Remove signboard 1' }).click();
await waitFor(async () => (await items().count()) === 0);
releaseList();
// Watched for 5 s after: a board shown again at any moment is a stale read winning.
const isBroughtBack = await waitFor(async () => (await items().count()) > 0, 5000);
check(
  '  removing the last two, no list read brings a board back',
  !isBroughtBack && draftBoards().length === 0,
  `a list read held: ${isListHeld}; ${JSON.stringify(draftBoards())}; ${await items().count()} in the editor`,
);
await exitEdit();

// The boards' draft, empty again, approved: the map moves on as it was.
await approveAll();

// ---- 5c. Export, the route both ways (the owner's ask of 2026-10-13)
await openCard(OUT[1]);
const exported = async (label) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    (async () => {
      await page.getByTestId('route-line-detail').getByRole('button', { name: 'Export' }).click();
      await page.getByRole('menuitem', { name: label, exact: true }).click();
    })(),
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), text: path ? readFileSync(path, 'utf8') : '' };
};
const bothWays = directionsOf(outRow()?.route_id ?? '');
const fullPoints = bothWays.reduce((sum, v) => sum + (v.shape?.coordinates.length ?? 0), 0);
n = log.length;
const csv = await exported('CSV');
const csvRows = csv.text
  .replace(/^\uFEFF/, '')
  .trimEnd()
  .split('\r\n');
check(
  'Export CSV: a row per point of both full lines, read on their own, under one header',
  csv.name.endsWith('.csv') &&
    csvRows[0] === 'route,direction,way,sequence,lng,lat' &&
    csvRows.length === 1 + fullPoints &&
    csvRows.some((r) => r.includes(',outbound,')) &&
    csvRows.some((r) => r.includes(',return,')) &&
    since(n).filter((x) => x.table === 'route_variant' && x.query.includes('select=shape'))
      .length >= 2,
  `${csv.name}: ${csvRows.length - 1} rows for ${fullPoints} points; ${said(since(n))}`,
);
const geo = JSON.parse((await exported('GeoJSON')).text);
check(
  '  GeoJSON: a FeatureCollection with both lines and their places',
  geo.type === 'FeatureCollection' &&
    geo.features.filter((f) => f.geometry.type === 'LineString').length === 2 &&
    geo.features.some((f) => f.geometry.type === 'Point'),
  JSON.stringify(geo.features.map((f) => f.geometry.type)),
);
const json = JSON.parse((await exported('JSON')).text);
check(
  '  JSON: the route and its directions, outbound first, each with its line',
  json.route?.id === outRow()?.route_id &&
    json.directions.map((v) => v.way).join() === 'outbound,return' &&
    json.directions.every((v) => v.line?.length > 1 && v.places.length >= 2),
  JSON.stringify(json.directions?.map((v) => [v.way, v.line?.length, v.places?.length])),
);

// ---- 6. Delete a direction, then draw it again
await openCard(OUT[1]);
// A refused step — here the draft the delete is stored as — is said, not
// swallowed (16). Delete again finishes it.
stub.fault = (method, table) => method === 'POST' && table === 'rpc/claim_draft';
await pressDelete();
await waitFor(async () => /refused this one, on purpose/.test(await body()));
check(
  'a refused step of the delete is said, not swallowed (16)',
  stub.fault === null && /refused this one, on purpose/.test(await body()),
  (await body()).slice(-160),
);
await dismissToasts();
n = log.length;
await pressDelete();
await waitFor(async () => (await page.getByRole('button', { name: 'Edit route' }).count()) === 0);
await page.waitForTimeout(500);
w = writesSince(n);
check(
  'Delete is approved in the same press, and empties the direction into a slot: the row stays, with no line (3)',
  directionsOf(outRoute?.id).length === 2 &&
    directionsOf(outRoute?.id).find((v) => v.id === outV?.id)?.shape === null &&
    !draftOf('route', outRoute?.id),
  said(w),
);
check(
  '  its links go with its line, and its overview',
  !tables.route_stop.some((l) => l.route_variant_id === outV?.id) &&
    directionsOf(outRoute?.id).find((v) => v.id === outV?.id)?.overview === null,
);
check(
  '  the route stays: its other way is drawn',
  tables.route.some((r) => r.id === outRoute?.id && r.status === 'approved'),
);
check('  and Delete again finishes it, no error shown', !/error|refused/i.test(await body()));
await drawLine(OUT);
check(
  "  the panel says this fills the route's empty slot",
  (await page.getByTestId('save-same-ends').count()) === 1 &&
    !/already has/.test(await page.getByTestId('save-same-ends').innerText()),
);
n = log.length;
await saveButton().click();
await waitFor(
  async () =>
    (await body()).includes('Saved as a draft') ||
    /already has this direction drawn/.test(await body()),
);
w = writesSince(n);
const refillDraft = draftOf('route', outRoute?.id);
check(
  '+ then Routes with the same ends fills the slot again in a draft of that route, not "already drawn" (3)',
  refillDraft?.is_new === false &&
    refillDraft.payload.directions.length === 2 &&
    refillDraft.payload.directions.every((v) => v.shape) &&
    !/already has this direction drawn/.test(await body()),
  (await body()).slice(-160),
);
await approveAll();
check(
  '  approved, one route, two drawn directions',
  tables.route.filter((r) => r.id === outRoute?.id).length === 1 &&
    directionsOf(outRoute?.id).length === 2 &&
    directionsOf(outRoute?.id).every((v) => v.shape),
  said(w),
);

await finish('save-test.png');
