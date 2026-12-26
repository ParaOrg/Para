// The route list for a tap where routes share a road, on /studio/?e2e=1.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/group-test.mjs
//
// The owner's layout of 2026-09-25: the routes under the tap one way round at
// a time, grouped by the place they leave from ("Tala", then → SM Fairview
// and → Novaliches), with a switch to show them all the way back — his route
// list here too since 2026-09-29 ("Studio too"): a RouteCard per place, only
// what is drawn, and SWITCH. The list lights every direction it shows, its
// lines alone; since the studio took the public map's route cards
// (2026-11-27, the owner: the commuter's way is the reference), a tap on a
// card off its rows opens its first row's trip, as there, its line alone lit
// with flowing chevrons and a circle at either end, and the empty map tapped
// goes back to the list. Nothing fades: the other way round and every route
// the list does not show stay drawn as they rest. A click on the light-blue
// way back switches the list to it, and a click on a shown line where its
// outbound runs too keeps the shown one.
// Reads made-up tables (fixtures/shared-road-tables.mjs) from the stand-in
// for the database, never the live ones: three routes on one road, each drawn
// both ways with hintuans along it, so every check here has what it needs on
// any day. It still finds its own spot, a vertex of one route lying on
// another route's line, and a check that skips fails the run.
import { chromium } from 'playwright';
import { SHARED_ROAD_TABLES } from './fixtures/shared-road-tables.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { BASE, emptyMapPoint, harness, waitForSource } from './lib/harness.mjs';
import { lookReaders } from './lib/looks.mjs';

// A computer's route line detail picks no ride (its stops move the map), so the trip's pick skips.
const { check, skip, tally } = harness({
  knownSkips: [
    'a hintuan row picks it: the route left whole, a circle at it, the rest past it paled over the lit line',
  ],
});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});
await page.addInitScript(lookReaders);
await fakeStudioDb(page, SHARED_ROAD_TABLES);

await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
if ((await waitForSource(page, 'saved-routes')).length === 0)
  throw new Error('no saved routes arrived in 20 s');

const lines = await page.evaluate(async () =>
  (await window.__src('saved-routes')).features.map((f) => ({
    id: f.properties.id,
    route: f.properties.routeId,
    coords: f.geometry.coordinates,
  })),
);

// Metres from p to a line, flat around p: fine at street scale.
const offLine = (p, coords) => {
  const k = Math.cos((p[1] * Math.PI) / 180);
  let best = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = [coords[i - 1], coords[i]];
    const [ax, ay, bx, by] = [(a[0] - p[0]) * k, a[1] - p[1], (b[0] - p[0]) * k, b[1] - p[1]];
    const [dx, dy] = [bx - ax, by - ay];
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy) * 111_320);
  }
  return best;
};

// The owner's two looks for the lines (2026-09-29), in the studio too: every
// one opaque in Map/RouteLine/surface-default, the lit ones drawn over them
// in …/surface-selected, and no layer shading a line. The hexes are
// map-colours.ts's, read from the dev server; a server that cannot serve it
// is held to two different colours.
const MAP = await page.evaluate(async () => {
  try {
    return (await import('/src/design-system/foundation/map-colours.ts')).MAP_COLOURS;
  } catch {
    return null;
  }
});
/**
 * The open trip's name, "origin → destination": a computer's route line detail's, or a trip card's;
 * '' with none open.
 */
const tripTitle = async () => {
  const detail = page.getByTestId('route-line-detail');
  if (await detail.count()) return (await detail.getAttribute('aria-label')) ?? '';
  return (await page.locator('[data-testid="card"] [data-testid="trip"]').count())
    ? ((await page.locator('[data-testid="card"]').first().getAttribute('aria-label')) ?? '')
    : '';
};
{
  const p = await page.evaluate(() => window.__paint());
  const twoLooks =
    p.shaded.length === 0 &&
    (MAP
      ? p.rest === MAP['Map/RouteLine/surface-default'] &&
        p.lit === MAP['Map/RouteLine/surface-selected']
      : !!p.rest && p.rest !== p.lit);
  check(
    'the studio paints the lines in the same two looks, none shaded',
    twoLooks,
    JSON.stringify(p),
  );
}

// A vertex in the middle stretch of one route that lies on another route's line.
let spot = null;
for (const a of lines) {
  if (spot) break;
  for (let i = Math.floor(a.coords.length * 0.2); i < a.coords.length * 0.8 && !spot; i += 5) {
    const p = a.coords[i];
    if (lines.some((b) => b.route !== a.route && offLine(p, b.coords) < 2)) spot = p;
  }
}

if (!spot) throw new Error('no two routes share a road in the made-up tables');
// The map's own pixels start below the studio's bar: a tap is given in the map's and
// lands in the page's.
// Measured at each tap: on a computer the list fills the left panel, beside the map, so the
// canvas moves as the list opens and closes.
const tap = async (x, y) => {
  const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(canvas.x + x, canvas.y + y);
};
{
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 17 });
  }, spot);
  await page.waitForTimeout(900);
  const [x, y] = await page.evaluate((c) => {
    const q = window.__map.project(c);
    return [q.x, q.y];
  }, spot);
  // The lines the app's own mouse box (±5 px) catches there.
  const caught = await page.evaluate(
    ([x, y]) => [
      ...new Set(
        window.__map
          .queryRenderedFeatures(
            [
              [x - 5, y - 5],
              [x + 5, y + 5],
            ],
            { layers: ['saved-routes-hit'] },
          )
          .map((f) => f.properties.id),
      ),
    ],
    [x, y],
  );
  // The mouse resting there, before any press: the route's name, and how many more run there.
  {
    const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
    await page.mouse.move(canvas.x + x - 2, canvas.y + y - 2);
    await page.mouse.move(canvas.x + x, canvas.y + y);
    const hint = page.getByTestId('route-name-hint');
    const said = await hint.innerText({ timeout: 3000 }).catch(() => 'nothing');
    check(
      'pointing where routes share a road names the topmost, and says how many more',
      /^.+ to .+ and \d+ more$/.test(said.trim()),
      said,
    );
    await page.mouse.move(canvas.x + canvas.width / 2, 20);
    await page.waitForTimeout(200);
    check('  the name goes as the mouse leaves the map', (await hint.count()) === 0);
  }
  await tap(x, y);
  await page.waitForTimeout(700);

  const chooser = page.locator('[data-testid="chooser"]');
  check('a tap where routes share a road opens the list', (await chooser.count()) === 1);
  /** Whether the list shows the way back (SWITCH's data-back). */
  const showsBack = async () =>
    (await page
      .locator('[data-testid="chooser-flip"]')
      .getAttribute('data-back', { timeout: 2000 })
      .catch(() => null)) === 'true';

  // What the list shows — each card's place, its rows and the directions
  // they open — what is lit, and what is drawn over it.
  const read = async () => {
    const origins = [];
    // Behind a trip opened from it the list is kept, hidden: nothing of it is read.
    const isListShown = (await chooser.count()) > 0 && (await chooser.isVisible());
    for (const o of isListShown
      ? await chooser.locator('[data-testid="chooser-origin"]').all()
      : []) {
      // A RouteCard's place is its name, the button that picks the card.
      const from = (await o.locator('[data-testid="chooser-select"]').innerText()).trim();
      const rows = [];
      for (const r of await o.locator('button[data-testid="chooser-item"]').all()) {
        const text = await r.innerText();
        rows.push({
          id: await r.getAttribute('data-direction'),
          to: text
            .replace('→', '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)[0],
          drawn: await r.isEnabled(),
          text,
        });
      }
      origins.push({ from, rows });
    }
    const listed = origins.flatMap((o) => o.rows.map((r) => r.id));
    const selected = await chooser.locator('[data-state="selected"]').count();
    await page.waitForTimeout(300);
    const map = await page.evaluate(async () => {
      const m = window.__map;
      const lit = (await window.__lit('saved-routes')) ?? [];
      // Every end, named or not: where its name was left off matters too (EndTitles' markers).
      const endList = window.__ends().map((e) => ({ name: e.name, named: e.named, at: e.at }));
      const ends = endList.length;
      const names = endList.filter((e) => e.named).map((e) => e.name);
      const centres = ((await window.__src('direction-arrows'))?.features ?? []).map((f) => {
        const ring = f.geometry.coordinates[0].map((c) => m.project(c));
        return [
          ring.reduce((s, q) => s + q.x, 0) / ring.length,
          ring.reduce((s, q) => s + q.y, 0) / ring.length,
        ];
      });
      let doubled = 0;
      for (let i = 0; i < centres.length; i++)
        for (let j = i + 1; j < centres.length; j++)
          if (Math.hypot(centres[i][0] - centres[j][0], centres[i][1] - centres[j][1]) < 3)
            doubled++;
      return { lit, ends, endList, names, chevrons: centres.length, doubled };
    });
    return { origins, listed, selected, ...map };
  };
  /**
   * Taps the card with the most ways out off its rows, as the public map's
   * list answers it: its first row's trip opens (the owner, 2026-11-22). Reads
   * what is lit then, and the trip's name.
   */
  const pick = async (r) => {
    const i = r.origins.reduce(
      (best, o, j) => (o.rows.length > r.origins[best].rows.length ? j : best),
      0,
    );
    await chooser.locator('[data-testid="chooser-select"]').nth(i).click();
    await page.waitForTimeout(600);
    const first = r.origins[i].rows[0];
    return { card: r.origins[i], first, title: await tripTitle(), ...(await read()) };
  };
  /** The empty map tapped: the studio's trip's way back; the list back at rest. */
  const tapEmpty = async () => {
    const at = await emptyMapPoint(page);
    if (!at) throw new Error('no empty map in sight to tap');
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(600);
  };

  // What each line under the lit ones is drawn at, as the map works it out
  // line by line: the camera pulls back so every line is on screen, then
  // returns, so the chevrons are still measured where they were. Unset is
  // MapLibre's default, 1: since the owner's two looks (2026-09-29) nothing
  // under the lit ones fades.
  const levels = () =>
    page.evaluate(async () => {
      const m = window.__map;
      const settle = () =>
        new Promise((r) => {
          m.once('idle', r);
          setTimeout(r, 4000);
        });
      const camera = {
        center: m.getCenter(),
        zoom: m.getZoom(),
        bearing: m.getBearing(),
        pitch: m.getPitch(),
      };
      let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const f of (await window.__src('saved-routes')).features)
        for (const [x, y] of f.geometry.coordinates)
          [w, s, e, n] = [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)];
      m.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 40, duration: 0 },
      );
      await settle();
      const byId = {};
      // Every resting layer: the light blue's, and each train line's pale (2026-10-13).
      const resting = m.getLayersOrder().filter((l) => /^saved-routes-(line|rail-)/.test(l));
      for (const f of m.queryRenderedFeatures({ layers: resting }))
        byId[f.properties.id] = f.layer.paint?.['line-opacity'] ?? 1;
      m.jumpTo(camera);
      await settle();
      return byId;
    });
  const opaque = (byId, ids) => ids.every((id) => byId[id] === 1);
  const same = (a, b) => a.length === b.length && a.every((id) => b.includes(id));
  /**
   * Metres between two points, flat around the first: fine at street scale.
   * A degree is the map's own — geo.ts's haversine, on a 6,371 km earth.
   */
  const apart = (a, b) =>
    Math.hypot((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 111_195;
  // direction-arrows.ts's SAME_END_M, and a metre either side of it for the
  // flat sum above.
  const SAME_END_M = 150;
  /**
   * The map's rule for naming ends, both halves: every place named, in the
   * list's words; a name twice only where those ends lie 150 m or more
   * apart; and an end left unnamed only where its name is already on the
   * map within 150 m — so a second label cannot quietly go either.
   */
  const namedRight = (endList, places) => {
    const named = endList.filter((e) => e.named);
    return (
      new Set(named.map((n) => n.name)).size === places.size &&
      named.every((n) => places.has(n.name)) &&
      named.every((a, i) =>
        named.every((b, j) => j <= i || a.name !== b.name || apart(a.at, b.at) >= SAME_END_M - 1),
      ) &&
      endList.every(
        (e) =>
          e.named ||
          !e.name ||
          named.some((n) => n.name === e.name && apart(n.at, e.at) < SAME_END_M + 1),
      )
    );
  };

  // `out` is the way round the list opens on, `back` the other: which is
  // outbound depends on the lines under the tap. Everything it shows is lit
  // till a card is picked; then that card's directions, with their arrows,
  // circles and names.
  const opened = { ...(await read()), firstBack: await showsBack() };
  check(
    'the list lights every direction it shows, no card picked',
    opened.selected === 0 &&
      opened.listed.length > 0 &&
      same([...new Set(opened.lit)], opened.listed),
    `${new Set(opened.lit).size} lit, ${opened.listed.length} listed, ${opened.selected} Selected`,
  );
  // Lit with no trip open: the lines alone, no chevrons and no ends, as on the public map.
  check(
    '  its lines alone: no chevrons and no end circles with no trip open',
    opened.chevrons === 0 && opened.ends === 0,
    `${opened.chevrons} chevron(s), ${opened.ends} circle(s)`,
  );
  const out = await pick(opened);
  // The routes under the tap, and every direction of theirs drawn: all of
  // them listed, one way round or the other.
  const tapped = new Set(caught.map((id) => lines.find((l) => l.id === id)?.route));
  const drawnHere = lines.filter((l) => tapped.has(l.route)).map((l) => l.id);
  const firstBack = opened.firstBack;
  const outRows = opened.origins.flatMap((o) => o.rows);
  const litOut = [...new Set(out.lit)];
  const listedOut = opened.listed;
  console.log(
    `      first (${firstBack ? 'the way back' : 'outbound'}): ${opened.origins.map((o) => `${o.from} → ${o.rows.map((r) => r.to + (r.drawn ? '' : ' (not mapped)')).join(', ')}`).join(' | ')}`,
  );
  check(
    'the routes are listed under the place they leave from',
    opened.origins.length >= 1 && outRows.length >= 2,
    `${opened.origins.length} place(s), ${outRows.length} row(s)`,
  );
  check(
    '  one place per name, no place listed twice',
    new Set(opened.origins.map((o) => o.from.toLowerCase())).size === opened.origins.length,
  );
  check(
    `  a tap on ${out.card.from}'s card off its rows opens its first row's trip, its line alone lit, nothing Selected`,
    out.title === `${out.card.from} → ${out.first.to}` &&
      same(litOut, [out.first.id]) &&
      (await chooser.locator('[data-state="selected"]').count()) === 0,
    `${out.title || 'no trip'}; ${litOut.length} lit`,
  );
  if (opened.listed.length > 1) {
    check(
      '  fewer than the list lit before',
      litOut.length < new Set(opened.lit).size,
      `${litOut.length} of ${new Set(opened.lit).size}`,
    );
  } else {
    skip('  fewer than the list lit before', 'the list lists one direction');
  }
  check(
    '  a circle at each end of each lit direction',
    out.ends === 2 * litOut.length,
    `${out.ends} circle(s)`,
  );
  // Every end named with the list's own words, each place once where its
  // ends meet: two ends of one name are one place within 150 m (SAME_END_M
  // in direction-arrows.ts), and each has its name further apart — as the
  // routes into SM Fairview from Tala and from Bagong Silang Phase 5 do, 649
  // m apart ("two labels are right", the owner, 2026-09-29).
  const placesOut = new Set([out.card.from, out.first.to]);
  check(
    '  each end is named, with the names the list uses, each place once where its ends meet',
    namedRight(out.endList, placesOut),
    `named ${out.names.join(', ')}`,
  );
  check('  chevrons flow on them', out.chevrons > 0, `${out.chevrons} chevron(s)`);
  check(
    '  where lit lines share a road, one stream: no chevron drawn twice',
    out.doubled === 0,
    `${out.doubled} doubled pair(s)`,
  );
  const levelsOut = await levels();
  // The empty map tapped leaves the trip for the list: everything listed lit.
  await tapEmpty();
  const letGo = await read();
  check(
    '  the empty map tapped goes back to the list: nothing Selected, every direction listed lit again',
    !(await tripTitle()) &&
      letGo.selected === 0 &&
      same(letGo.listed, opened.listed) &&
      same([...new Set(letGo.lit)], letGo.listed),
    `${new Set(letGo.lit).size} lit, ${letGo.listed.length} listed, ${letGo.selected} Selected`,
  );

  const flip = page.locator('[data-testid="chooser-flip"]');
  check('the list offers SWITCH', (await flip.count()) === 1 && (await flip.isEnabled()));
  await flip.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(500);
  const switched = await read();
  check(
    '  SWITCH: the other way round, all of it lit, nothing Selected',
    switched.selected === 0 &&
      switched.listed.length > 0 &&
      !same(switched.listed, opened.listed) &&
      same([...new Set(switched.lit)], switched.listed),
    `${new Set(switched.lit).size} lit, ${switched.listed.length} listed, ${switched.selected} Selected`,
  );
  const back = await pick(switched);
  const backRows = switched.origins.flatMap((o) => o.rows);
  const litBack = [...new Set(back.lit)];
  const listedBack = switched.listed;
  console.log(
    `      after SWITCH: ${switched.origins.map((o) => `${o.from} → ${o.rows.map((r) => r.to + (r.drawn ? '' : ' (not mapped)')).join(', ')}`).join(' | ')}`,
  );
  check(
    'SWITCH lists the same routes the other way round',
    same([...listedOut, ...listedBack], drawnHere),
    `${listedOut.length} + ${listedBack.length} listed, ${drawnHere.length} drawn under the tap`,
  );
  // By name only where every route under the tap is drawn both ways: a way
  // still to draw is not listed, so its place has no row to go back to.
  if (![...tapped].every((r) => lines.filter((l) => l.route === r).length === 2)) {
    skip('  each leaves from where it was going', 'a route under the tap is drawn one way only');
  } else {
    check(
      '  each leaves from where it was going',
      opened.origins.every((o) =>
        o.rows.every((r) =>
          switched.origins.some((b) => b.from === r.to && b.rows.some((s) => s.to === o.from)),
        ),
      ),
    );
  }
  check(
    `  a tap on ${back.card.from}'s card then opens its first row's trip, none of the first lit`,
    back.title === `${back.card.from} → ${back.first.to}` &&
      same(litBack, [back.first.id]) &&
      litBack.every((id) => !litOut.includes(id)),
    `${back.title || 'no trip'}; ${litBack.length} lit`,
  );
  check('  the circles follow', back.ends === 2 * litBack.length, `${back.ends} circle(s)`);
  const placesBack = new Set([back.card.from, back.first.to]);
  check(
    '  and so do the names',
    namedRight(back.endList, placesBack),
    `named ${back.names.join(', ')}`,
  );
  // The owner dropped "not mapped yet" from the list (2026-09-28): a row
  // that opens nothing is no row.
  check(
    '  only drawn directions are listed, each row one that opens',
    [...outRows, ...backRows].every((r) => r.drawn) &&
      [...listedOut, ...listedBack].every((id) => drawnHere.includes(id)),
    `${outRows.length} + ${backRows.length} row(s), ${[...outRows, ...backRows].filter((r) => !r.drawn).length} disabled`,
  );
  // Outbound where an outbound line was under the tap, the way back where only ways back were.
  const outbound = firstBack ? listedBack : listedOut;
  check(
    'the list opened the way round under the tap',
    firstBack === !caught.some((id) => outbound.includes(id)),
    `caught ${caught.length} line(s), ${caught.filter((id) => outbound.includes(id)).length} outbound; opened ${firstBack ? 'the way back' : 'outbound'}`,
  );

  // Two looks, no fading (the owner, 2026-09-29): the other way round, and
  // whatever the list does not show, stay drawn as they rest, opaque.
  const levelsBack = await levels();
  await tapEmpty();
  check(
    'the other way round still shows, opaque, while one way is listed',
    opaque(levelsOut, listedBack),
    `${listedBack.length} drawn the other way: ${listedBack.map((id) => levelsOut[id]).join(', ')}`,
  );
  check(
    '  after SWITCH the first way does',
    opaque(levelsBack, listedOut),
    `${listedOut.length} drawn the first way: ${listedOut.map((id) => levelsBack[id]).join(', ')}`,
  );
  const unlisted = lines
    .map((l) => l.id)
    .filter((id) => !listedOut.includes(id) && !listedBack.includes(id));
  if (unlisted.length === 0) {
    skip(
      '  a route the list does not show stays as it rests',
      'every saved route is under this tap',
    );
  } else {
    check(
      '  a route the list does not show stays as it rests',
      opaque(levelsOut, unlisted) && opaque(levelsBack, unlisted),
      `${unlisted.length} not listed: ${unlisted.map((id) => `${levelsOut[id]}/${levelsBack[id]}`).join(', ')}`,
    );
  }

  // A row opens that direction's card.
  const place = switched.origins.find((o) => o.rows.some((r) => r.drawn));
  const row = place?.rows.find((r) => r.drawn);
  if (!place || !row) {
    skip('a row opens that direction', 'nothing drawn the way back');
  } else {
    // Straight away, whether its card is picked or not (the owner, 2026-09-29).
    const placeCard = chooser
      .locator('[data-testid="chooser-origin"]')
      .nth(switched.origins.indexOf(place));
    await placeCard.locator('button[data-testid="chooser-item"]:enabled').first().click();
    await page.waitForTimeout(600);
    // The trip card the public map opens, the studio's too since 2026-09-30:
    // its sheet is named "origin → destination".
    const title = await tripTitle();
    check("a row opens that direction's card", title === `${place.from} → ${row.to}`, title);
    const litOne = ((await page.evaluate(() => window.__lit('saved-routes'))) ?? []).length;
    const endsOne = await page.evaluate(() => window.__ends().length);
    check(
      '  lit alone, with its two circles',
      litOne === 1 && endsOne === 2,
      `${litOne} lit, ${endsOne} circle(s)`,
    );
    // Its way back, and every other line, stay as they rest (two looks).
    const openId = ((await page.evaluate(() => window.__lit('saved-routes'))) ?? [''])[0];
    const openRoute = lines.find((l) => l.id === openId)?.route;
    const twins = lines.filter((l) => l.route === openRoute && l.id !== openId).map((l) => l.id);
    const one = await levels();
    const others = Object.keys(one).filter((id) => id !== openId);
    check(
      '  its way back, and the rest, stay as they rest',
      opaque(one, [...twins, ...others]),
      `${twins.length} way back, ${others.length} other line(s)`,
    );
    // A hintuan picked on the trip, as on the public map since 2026-09-30 (the
    // owner: "most of the interaction of public map should be in studio"):
    // the route left whole and no get-off circles, a circle popping up at the
    // hintuan, and since 2026-10-12 the rest of the line past it drawn over
    // the lit line in the card's surface-pale (the owner's ask); a second tap
    // lets it go, circle, rest and all. The middle hintuan is the one checked.
    const cardEl = page.locator('[data-testid="card"]').first();
    const hintuanRows = cardEl.locator('[data-testid="trip-hintuan"]');
    const isDetail = (await page.getByTestId('route-line-detail').count()) > 0;
    if (isDetail || (await hintuanRows.count()) === 0) {
      skip(
        '  a hintuan row picks it: the route left whole, a circle at it, the rest past it paled over the lit line',
        isDetail
          ? "a computer's route line detail picks no ride: its stops move the map"
          : 'no hintuan on this direction',
      );
    } else {
      const pickedIndex = Math.floor(((await hintuanRows.count()) - 1) / 2);
      const hintuanRow = hintuanRows.nth(pickedIndex);
      const pick = hintuanRow.locator('button[data-testid="trip-hintuan-pick"]');
      await pick.scrollIntoViewIfNeeded();
      await pick.click();
      await page.waitForTimeout(900);
      const onMap = async () =>
        page.evaluate(async () => {
          const trip = document.querySelector('[data-testid="trip"]');
          // A road ride's rest: a line at rest, Map/RouteLine/surface-default (its own variable; the
          // @theme inline alias is never emitted), as the DOM computes it, oklch as the
          // rings come: what the dots along the rest wear.
          const probe = document.createElement('span');
          // A train's is its line's, Map/Rail/<line>/surface-pale (2026-10-13).
          const livery = trip?.dataset.livery ?? '';
          // The ferry's is Map/Ferry/surface-pale.
          probe.style.backgroundColor = /rail-way/.test(livery)
            ? `var(--map-rail-${livery}-surface-pale)`
            : livery === 'ferry'
              ? 'var(--map-ferry-surface-pale)'
              : 'var(--map-route-line-surface-default)';
          document.body.append(probe);
          const cardPale = getComputedStyle(probe).backgroundColor;
          // The line's colour is a card's surface in the trip's livery (livery-line.ts): read off
          // CARD_SURFACE's classes, the colour the map draws the trip's line in.
          const { CARD_SURFACE } = await import('/src/features/routes/cards/livery-card.ts');
          probe.style.backgroundColor = '';
          probe.className = CARD_SURFACE[livery] ?? '';
          const lineColour = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return {
            lit: ((await window.__lit('saved-routes')) ?? []).length,
            rest: ((await window.__src('ride-rest'))?.features ?? []).length,
            dots: document.querySelectorAll('[data-testid="ride-dot"]').length,
            pins: document.querySelectorAll('[data-testid="hintuan-pin"]').length,
            // The dots along the line (StationLabels): along the rest past the pick, or before it, and their rings.
            stations: [...document.querySelectorAll('[data-testid="station-label"]')].map((e) => ({
              paled: e.hasAttribute('data-paled'),
              ring: getComputedStyle(e.querySelector('.station-label-tap > span:first-child'))
                .backgroundColor,
            })),
            line: lineColour,
            pale: cardPale,
          };
        });
      const seen = await onMap();
      check(
        '  a hintuan row picks it: the route left whole, a circle at it, the rest past it paled over the lit line',
        (await hintuanRow.getAttribute('data-state')) === 'selected' &&
          seen.lit === 1 &&
          seen.rest === 1 &&
          seen.dots === 0 &&
          seen.pins === 1,
        `${seen.lit} lit; ${seen.rest} stretch(es) at rest; ${seen.pins} circle(s); ${seen.dots} get-off circle(s)`,
      );
      // The dots along the rest ring in its pale, the ones before the pick in
      // the line's colour (the owner's ask, 2026-10-12): the rows after the
      // picked one, as on the public map.
      const paled = seen.stations.filter((s) => s.paled);
      const before = seen.stations.filter((s) => !s.paled);
      const rowsAfter = (await hintuanRows.count()) - 1 - pickedIndex;
      const rings = (dots) => [...new Set(dots.map((s) => s.ring))].join(', ') || 'none';
      check(
        "  the dots along the rest ringed in the card's pale, the ones before the hintuan in the line's colour",
        paled.length === rowsAfter &&
          before.length === pickedIndex &&
          seen.pale !== 'rgba(0, 0, 0, 0)' &&
          seen.pale !== seen.line &&
          paled.every((s) => s.ring === seen.pale) &&
          before.every((s) => s.ring === seen.line),
        `${paled.length} dot(s) along the rest for ${rowsAfter} row(s) past the pick, ringed ${rings(paled)} (the pale ${seen.pale}); ${before.length} before it for ${pickedIndex} row(s), ringed ${rings(before)} (the line ${seen.line})`,
      );
      await pick.click();
      await page.waitForTimeout(400);
      const after = await onMap();
      check(
        '  and a second tap lets it go, its circle and the pale rest too, no dot along it',
        after.pins === 0 &&
          after.rest === 0 &&
          after.stations.every((s) => !s.paled) &&
          after.lit === 1,
        `${after.pins} circle(s), ${after.rest} stretch(es) at rest, ${after.stations.filter((s) => s.paled).length} dot(s) along it, ${after.lit} lit`,
      );
    }
    // A trip a list's row opened closes in two Escapes, as on the public map: back to the list,
    // then the list.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    check(
      '  Escape leaves the trip for the list it was opened from',
      !(await tripTitle()) && (await chooser.isVisible()),
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    check('  the list closes', (await chooser.count()) === 0);
    const endsNone = await page.evaluate(() => window.__ends().length);
    check('  closing it leaves no circles', endsNone === 0, `${endsNone} circle(s)`);
  }

  // ------------------------------------------- clicks while the list is open

  /**
   * Tap the spot again and set the list the way round asked for; what it
   * shows, no card picked: the directions it lists that way round, all lit,
   * and what a tap where directions overlap keeps to (useSavedRoutes'
   * `shown`).
   */
  const reopen = async (wantBack) => {
    await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 17 });
    }, spot);
    await page.waitForTimeout(700);
    // Projected again, as in clickAt: a card open in the left panel narrows the map.
    const q = await page.evaluate((c) => window.__map.project(c), spot);
    await tap(q.x, q.y);
    await page.waitForTimeout(700);
    if ((await showsBack()) !== wantBack) {
      await page.locator('[data-testid="chooser-flip"]').click();
      await page.waitForTimeout(500);
    }
    return (await read()).listed;
  };
  /**
   * The first of up to eight points, spread along `coords`, where what the
   * app's own mouse box (±5 px) catches at zoom 17 passes `ok`; with `at`,
   * the point itself, for clickAt to come back to.
   */
  const findSpot = async (coords, ok) => {
    for (const c of coords.filter((_, i) => i % Math.max(1, Math.floor(coords.length / 8)) === 0)) {
      await page.evaluate((c) => {
        window.__map.jumpTo({ center: c, zoom: 17 });
      }, c);
      await page.waitForTimeout(600);
      const p = await page.evaluate((c) => {
        const m = window.__map;
        const q = m.project(c);
        const box = [
          [q.x - 5, q.y - 5],
          [q.x + 5, q.y + 5],
        ];
        const ids = (layer) => [
          ...new Set(m.queryRenderedFeatures(box, { layers: [layer] }).map((f) => f.properties.id)),
        ];
        return {
          x: q.x,
          y: q.y,
          ids: ids('saved-routes-hit'),
          stops: ids('saved-stops-fill').length,
        };
      }, c);
      if (ok(p)) return { ...p, at: c };
    }
    return null;
  };
  /**
   * Click there; what is shown afterwards — the list's directions, or the
   * card's lit one — and what the list or card says. The camera goes back
   * to where the spot was measured first: a card picked since takes in its
   * routes, as on the public map (2026-10-01), and leaves the spot elsewhere.
   */
  const clickAt = async (p) => {
    await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 17 });
    }, p.at);
    await page.waitForTimeout(600);
    // Projected again: the map may be wider or narrower than when the spot was found.
    const q = await page.evaluate((c) => window.__map.project(c), p.at);
    await tap(q.x, q.y);
    await page.waitForTimeout(700);
    const now = await read();
    const shown = now.origins.length
      ? `list: ${now.origins.map((o) => `${o.from} → ${o.rows.map((r) => r.to).join(', ')}`).join(' | ')}`
      : `card: ${(await tripTitle()) || 'none'}`;
    return {
      lit: now.origins.length > 0 ? now.listed : [...new Set(now.lit)],
      sheet: now.origins.length > 0,
      shown,
    };
  };
  const every3 = (l) => l.coords.filter((_, i) => i % 3 === 0);
  const routeOf = (id) => lines.find((l) => l.id === id)?.route;

  // With the list on the outbound, a click on the light-blue way back, away
  // from the lines it shows, switches to it: the owner's report of 2026-09-25,
  // "it's not switching". Where two ways back share a road the click catches
  // both, and the list opened on the outbound again, lighting lines nowhere
  // near the click.
  {
    const shownNow = await reopen(false);
    // The way back: the listed routes' lines the list is not showing.
    const wayBack = lines.filter(
      (l) => !shownNow.includes(l.id) && shownNow.some((id) => routeOf(id) === l.route),
    );
    const shownLines = lines.filter((l) => shownNow.includes(l.id));
    const far = wayBack
      .flatMap(every3)
      .filter((c) => shownLines.every((l) => offLine(c, l.coords) > 40));
    const target = await findSpot(
      far,
      (p) => p.ids.length > 0 && !p.ids.some((id) => shownNow.includes(id)),
    );
    if (!target) {
      skip(
        'a click on the light-blue way back switches to it',
        'no stretch of a way back runs 40 m clear of the lines shown',
      );
    } else {
      const after = await clickAt(target);
      check(
        'a click on the light-blue way back switches to it',
        target.ids.every((id) => after.lit.includes(id)) &&
          !after.lit.some((id) => shownNow.includes(id)) &&
          (!after.sheet || (await showsBack())),
        `caught ${target.ids.length} line(s), ${after.shown}`,
      );
    }
  }

  // With the list on the way back, a click on a line it shows where its
  // route's outbound runs on the same road keeps the shown one: the owner's ask of
  // 2026-09-25 (a click on the lit Novaliches → Tala opened Tala →
  // Novaliches). One route under the click opens its card; more keep the list.
  /** Where one route alone runs both ways on one road, one of them shown; and which. */
  const bothWaysSpot = async (shownNow) => {
    const twinOf = (l) => lines.find((o) => o.route === l.route && o.id !== l.id);
    const bothWays = lines
      .filter((l) => shownNow.includes(l.id) && twinOf(l))
      .flatMap((l) =>
        every3(l).filter(
          (c) =>
            offLine(c, twinOf(l).coords) < 2 &&
            lines.every((o) => o.route === l.route || offLine(c, o.coords) > 40),
        ),
      );
    const alone = await findSpot(
      bothWays,
      (p) => p.ids.length === 2 && p.stops === 0 && p.ids.some((id) => shownNow.includes(id)),
    );
    return alone && { alone, litId: alone.ids.find((id) => shownNow.includes(id)) };
  };
  {
    const spot = await bothWaysSpot(await reopen(true));
    if (!spot) {
      skip(
        'a click on a shown line where its outbound runs too keeps the shown one',
        'no stretch where one route alone runs both ways on one road',
      );
    } else {
      const after = await clickAt(spot.alone);
      check(
        'a click on a shown line where its outbound runs too keeps the shown one',
        after.lit.length === 1 && after.lit[0] === spot.litId,
        after.shown,
      );
    }
  }
  {
    const shownNow = await reopen(true);
    const near = lines
      .filter((l) => shownNow.includes(l.id))
      .flatMap(every3)
      .filter((c) => lines.some((o) => !shownNow.includes(o.id) && offLine(c, o.coords) < 8));
    const mixed = await findSpot(
      near,
      (p) =>
        p.ids.some((id) => shownNow.includes(id)) &&
        p.ids.some((id) => !shownNow.includes(id)) &&
        new Set(p.ids.map(routeOf)).size >= 2,
    );
    if (!mixed) {
      skip(
        '  and where more routes run, the list keeps the way back',
        'no lit stretch where another route and an outbound run too',
      );
    } else {
      const after = await clickAt(mixed);
      check(
        '  and where more routes run, the list keeps the way back',
        after.sheet &&
          (await showsBack()) &&
          mixed.ids.filter((id) => shownNow.includes(id)).every((id) => after.lit.includes(id)),
        `caught ${mixed.ids.length} line(s), ${after.shown}`,
      );
    }
  }
  // The filter, in the studio as on the public map (README decisions 12 and 14): under each kind
  // of ride the map lights just what the list shows, All lights the whole list again, and a new
  // list starts at All: keeping the picks is the public map's alone. Last, as a filter moves the
  // camera.
  {
    const all = await reopen(false);
    const filterButton = page.locator('[data-testid="chooser-filter"]');
    // The menu's switches apply as they are tapped: Clear all, then the one kind on, then ✕.
    const filterTo = async (label) => {
      const menu = page.getByTestId('mode-filter');
      await filterButton.click();
      await menu.getByRole('button', { name: 'Clear all' }).click();
      if (label !== 'All') await menu.getByRole('switch', { name: label, exact: true }).click();
      await menu.getByRole('button', { name: 'Close' }).click();
      await page.waitForTimeout(500);
    };
    const agree = [];
    for (const label of [
      'Jeepney',
      'E-Jeep',
      'UV Express',
      'Bus',
      'Premium Bus / P2P',
      'Train',
      'Ferry',
    ]) {
      await filterTo(label);
      const under = await read();
      agree.push({
        label,
        listed: under.listed.length,
        ok: same([...new Set(under.lit)], under.listed),
      });
    }
    check(
      "the studio list's filter lights just what the list shows under each kind of ride",
      all.length > 0 && agree.every((a) => a.ok) && agree.some((a) => a.listed < all.length),
      agree.map((a) => `${a.label} ${a.ok ? 'ok' : 'off'} ${a.listed}`).join(', ') +
        ` of ${all.length}`,
    );
    await filterTo('All');
    const whole = await read();
    check(
      '  All lights the whole list again',
      same([...new Set(whole.lit)], all) && same(whole.listed, all),
      `${new Set(whole.lit).size} lit, ${whole.listed.length} listed of ${all.length}`,
    );
    await filterTo('Ferry');
    await reopen(false);
    const label = await filterButton.getAttribute('aria-label');
    check('  a new list starts at All', label === 'Filter', String(label));
  }
}

// ------------------------------------------- the browser's Back, as on the public map

// Back takes the cards away one at a time, the trip first, then the list, the address kept; on
// another map it is the map switch's, back to the Playground, its cards as they were left.
{
  const studioMap = () => new URL(page.url()).searchParams.get('map');
  await tap(
    ...(await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 17 });
      const q = window.__map.project(c);
      return [q.x, q.y];
    }, spot)),
  );
  await page.waitForTimeout(700);
  const chooser = page.locator('[data-testid="chooser"]');
  const address = page.url();
  await chooser.locator('button[data-testid="chooser-item"]:enabled').first().click();
  await page.waitForTimeout(600);
  const tripOpen = !!(await tripTitle());
  await page.goBack();
  await page.waitForTimeout(600);
  check(
    "Back leaves a list's trip for the list, the address kept",
    tripOpen && !(await tripTitle()) && (await chooser.isVisible()) && page.url() === address,
    `trip ${tripOpen}; then ${(await tripTitle()) || 'no trip'}, ${page.url()}`,
  );
  await page.goBack();
  await page.waitForTimeout(600);
  check(
    '  Back again closes the list, in the Playground still',
    (await chooser.count()) === 0 && studioMap() === null,
    `${await chooser.count()} list(s), map ${studioMap()}`,
  );
  // The list again, then the Public map: Back there is the switch's, the Playground's list kept.
  await tap(
    ...(await page.evaluate((c) => {
      const q = window.__map.project(c);
      return [q.x, q.y];
    }, spot)),
  );
  await page.waitForTimeout(700);
  const listOpen = (await chooser.count()) === 1;
  await page.getByRole('radio', { name: 'Public' }).check({ force: true });
  await page.waitForTimeout(600);
  const onPublic = studioMap() === 'public';
  await page.goBack();
  await page.waitForTimeout(800);
  check(
    '  Back on another map goes back to the Playground, its list as it was left',
    listOpen &&
      onPublic &&
      studioMap() === null &&
      (await page.getByRole('radio', { name: 'Playground' }).isChecked()) &&
      (await chooser.isVisible()),
    `list ${listOpen}, public ${onPublic}; map ${studioMap()}, list shown ${await chooser.isVisible().catch(() => false)}`,
  );
  await page.goBack();
  await page.waitForTimeout(600);
  check(
    '  and Back then closes the list',
    (await chooser.count()) === 0 && studioMap() === null,
    `${await chooser.count()} list(s), map ${studioMap()}`,
  );
}

// A trip left open in the Playground waits through the Contributors map, which draws on the same
// map: an empty tap there closes nothing of it.
{
  const contributors = page.getByRole('radio', { name: 'Contributors' });
  if ((await contributors.count()) === 0) {
    skip(
      "an empty tap on the Contributors map leaves the Playground's trip open",
      'the Contributors map is off in this build (VITE_CONTRIBUTIONS)',
    );
  } else {
    await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 17 });
    }, spot);
    await page.waitForTimeout(600);
    await tap(...(await page.evaluate((c) => Object.values(window.__map.project(c)), spot)));
    await page.waitForTimeout(700);
    await page
      .locator('[data-testid="chooser"] button[data-testid="chooser-item"]:enabled')
      .first()
      .click();
    await page.waitForTimeout(600);
    const opened = await tripTitle();
    await contributors.check({ force: true });
    await page.waitForTimeout(800);
    // Signed out, the Contributors map stands its sign-in over the map: the map's own click is
    // fired, at a point clear of every line and box, as a signed-in editor's tap would land.
    const at = await page.evaluate(() => {
      const m = window.__map;
      const { width, height } = m.getCanvas().getBoundingClientRect();
      const layers = ['saved-routes-hit', 'saved-stops-dot', 'saved-stops-fill'].filter((l) =>
        m.getLayer(l),
      );
      for (let y = 60; y < height - 60; y += 20)
        for (let x = 60; x < width - 60; x += 20) {
          const box = [
            [x - 25, y - 25],
            [x + 25, y + 25],
          ];
          if (m.queryRenderedFeatures(box, { layers }).length > 0) continue;
          const point = { x, y };
          m.fire('click', {
            point,
            lngLat: m.unproject([x, y]),
            originalEvent: new MouseEvent('click'),
          });
          return point;
        }
      return null;
    });
    await page.getByRole('radio', { name: 'Playground' }).check({ force: true });
    await page.waitForTimeout(800);
    const back = await tripTitle();
    check(
      "an empty tap on the Contributors map leaves the Playground's trip open, there on return",
      !!opened && !!at && back === opened,
      `opened ${opened || 'none'}; tapped ${at ? 'the empty map' : 'nothing'}; back to ${back || 'none'}`,
    );
  }
}

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
tally({ blankLine: false });
