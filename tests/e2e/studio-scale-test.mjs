// The editor at scale: how /studio/?e2e=1 opens with 5,000 directions and 510
// hotspots, made from today's map — as many copies of its directions as make
// about 5,000 (copiesFor), and of its hotspots as make 500 (the suite prints
// the counts), shifted across a grid 25 copies wide — served by a stand-in for the
// database's REST API. The rows are as the database keeps them: a line with a
// point every 20 m or so (what the router gives), the drawing beside it
// (control_points, segments) and 15-decimal coordinates. No tiles, no router,
// no database: this runs the same on a laptop, in a sandbox and on a GitHub
// runner.
//
//   node tests/e2e/studio-scale-test.mjs     against http://localhost:5173
//
// Why this exists: on 2026-09-25 the editor read every column of every
// direction on open, 25 MB for 1,000 of them, and asked for the links table
// a page at a time, 14 round trips. Future-proofing stage 2 changed what is
// asked for, and this keeps it so: the list carries no drawings, a
// direction's drawing is read only when a line is followed, the pages after
// the first are asked for together, and the map opens and lights within
// loose budgets (a runner is slower than a laptop) that catch the next
// regression rather than time the app. In development the page renders its
// effects twice (StrictMode), so every load is asked for twice here.
//
// Since 2026-09-29 (0009, stage 8 of the clean-up) the rows carry an
// `overview` too — the line thinned at 5 m — and the list asks for it
// instead of the line: a lit direction's full line is read on its own, and
// its orange stretches are worked out then.
import { chromium } from 'playwright';
import { copiesFor, readPublished, shift } from './lib/big-map.mjs';
import { BASE, bareStyle, harness } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { filterRecordings } from './lib/filter-recordings.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { busyReader, countLongTasks, startProfile, whereItWent } from './lib/profile.mjs';

/** Seconds from the navigation to the first route line on the screen. */
const LINES_WITHIN_S = 15;
/** Seconds the main thread may spend in long tasks while opening. */
const BUSY_WITHIN_S = 10;
/** Seconds from a click on a line to that route being lit. */
const LIT_WITHIN_S = 5;
/** Seconds from signing in to the Contributors map's list and lines on the screen. */
const CONTRIBUTORS_WITHIN_S = 15;
/** Seconds from choosing another period or Show hidden to the list and map agreeing on it. */
const FILTER_WITHIN_S = 5;
/**
 * How many times as long as the bare map's pan the same pan may keep the main
 * thread busy with the uploads on it. A runner draws a map in software, so the
 * bare pan is slow on its own: the budget is for what the uploads add.
 */
const PAN_COST_FACTOR = 2;
/** Metres between points on a stored line, about what the router gives. */
const POINT_EVERY_M = 20;

const { check, tally } = harness();

// ------------------------------------------------------------- the tables
const m = readPublished();
const COPIES = copiesFor(m.variants.length);
// Shifted, and with the digits a save used to keep.
const mv = (c, [dx, dy], j) => [
  c[0] + dx + (j % 9) * 1e-9 + 3e-12,
  c[1] + dy + (j % 7) * 1e-9 + 7e-12,
];
const haversine = (a, b) => {
  const r = Math.PI / 180;
  const x = (b[0] - a[0]) * r * Math.cos(((a[1] + b[1]) / 2) * r);
  const y = (b[1] - a[1]) * r;
  return Math.sqrt(x * x + y * y) * 6_371_000;
};
/** The published line, thinned to its bends, with a point every POINT_EVERY_M again as the router drew it. */
const dense = (line) => {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.round(haversine(a, b) / POINT_EVERY_M));
    for (let t = 1; t <= n; t++)
      out.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  return out;
};
/** The overview a save writes beside the line (line-precision.ts overviewOf): Douglas–Peucker at 5 m, five decimals. */
const overviewOf = (line) => {
  const flat = (p, a, b) => {
    const k = Math.cos((a[1] * Math.PI) / 180);
    const [px, py, bx, by] = [(p[0] - a[0]) * k, p[1] - a[1], (b[0] - a[0]) * k, b[1] - a[1]];
    const l2 = bx * bx + by * by;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / l2));
    return Math.hypot(px - t * bx, py - t * by) * 111_195;
  };
  const keep = line.map((_, i) => i === 0 || i === line.length - 1);
  const stack = [[0, line.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = -1,
      worstD = 5;
    for (let i = a + 1; i < b; i++) {
      const d = flat(line[i], line[a], line[b]);
      if (d > worstD) {
        worstD = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = true;
      stack.push([a, worst], [worst, b]);
    }
  }
  return line
    .filter((_, i) => keep[i])
    .map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
};
const now = '2026-09-25T12:00:00+00:00';
const variants = [];
const stops = [];
const links = [];
for (let k = 0; k < COPIES; k++) {
  const d = shift(k);
  for (const v of m.variants) {
    const line = v.shape ? dense(v.shape.coordinates).map((c, j) => mv(c, d, j)) : null;
    variants.push({
      id: `${v.id}-${k}`,
      route_id: `${v.route_id}-${k}`,
      owner_id: 'owner',
      direction_name: null,
      origin_terminal: null,
      destination_terminal: null,
      shape: line && { type: 'LineString', coordinates: line },
      overview: line && { type: 'LineString', coordinates: overviewOf(line) },
      control_points: line ? [line[0], line[line.length - 1]] : [],
      segments: line ? [{ snap: 'snapped', coordinates: line }] : [],
      reversed: v.reversed,
      confidence: v.confidence ?? 'drawn',
      borrowed_from: null,
      borrowed_part: null,
      borrowed_m: null,
      created_at: now,
      updated_at: now,
      route: {
        id: `${v.route.id}-${k}`,
        owner_id: 'owner',
        signboard: v.route.signboard ?? null,
        route_code: null,
        short_name: null,
        long_name: v.route.long_name ?? null,
        mode: v.route.mode,
        fare_note: v.route.fare_note ?? null,
        fare_as_of: null,
        head_stop_id: `${v.route.head_stop_id}-${k}`,
        tail_stop_id: `${v.route.tail_stop_id}-${k}`,
        via: v.route.via ?? null,
        created_at: now,
        updated_at: now,
      },
    });
  }
  if (k < Math.ceil(500 / Math.max(1, m.stops.length))) {
    for (const s of m.stops) {
      stops.push({
        ...s,
        id: `${s.id}-${k}`,
        owner_id: 'owner',
        point: { ...s.point, coordinates: mv(s.point.coordinates, d, k) },
        area: s.area && {
          ...s.area,
          coordinates: s.area.coordinates.map((r) => r.map((c, j) => mv(c, d, j))),
        },
        created_at: now,
      });
    }
  }
  for (const l of m.links)
    links.push({
      route_variant_id: `${l.route_variant_id}-${k}`,
      stop_id: `${l.stop_id}-${k}`,
      stop_sequence: l.stop_sequence,
    });
}
const tables = { route_variant: variants, stop: stops, route_stop: links };
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
console.log(
  `\n(${variants.length} directions, ${stops.length} hotspots, ${links.length} links; as the database keeps them: ` +
    Object.entries(tables)
      .map(([k, v]) => `${k} ${mb(JSON.stringify(v).length)}`)
      .join(', ') +
    ')\n',
);

// ---------------------------------------------------------- the stand-in
/** The columns a select asks for, or null for all of them. `route:route(*)` is the column `route`; the embed beside a `*`, a station's entry points, is left out, as for a map with none. */
const columnsOf = (select) =>
  !select || select.split(',').includes('*')
    ? null
    : select.split(',').map((c) => c.trim().split(':')[0].split('(')[0]);
const pick = (row, cols) =>
  cols ? Object.fromEntries(cols.filter((c) => c in row).map((c) => [c, row[c]])) : row;
/** What the stand-in was asked, in order. */
const asked = [];
const serve = (route) => {
  const req = route.request();
  const u = new URL(req.url());
  const table = u.pathname.split('/rest/v1/')[1];
  let rows = tables[table] ?? [];
  // The filters the editor uses: id=eq.<id> or in.(…), kind=eq.<kind>,
  // <column>=is.null and not.is.null (area, overview, shape).
  for (const [k, v] of u.searchParams) {
    if (k === 'id' && v.startsWith('eq.')) rows = rows.filter((r) => r.id === v.slice(3));
    if (k === 'id' && v.startsWith('in.('))
      rows = rows.filter((r) => v.slice(4, -1).split(',').includes(r.id));
    if (k === 'kind' && v.startsWith('eq.')) rows = rows.filter((r) => r.kind === v.slice(3));
    if (v === 'is.null') rows = rows.filter((r) => r[k] == null);
    if (v === 'not.is.null') rows = rows.filter((r) => r[k] != null);
  }
  const offset = Number(u.searchParams.get('offset') ?? 0);
  const limit = Number(u.searchParams.get('limit') ?? 1000);
  const cols = columnsOf(u.searchParams.get('select'));
  const whole = rows.slice(offset, offset + limit);
  const chunk = whole.map((r) => pick(r, cols));
  const one = /object/.test(req.headers().accept ?? '');
  const body = JSON.stringify(one ? (chunk[0] ?? null) : chunk);
  // `wholeBytes`: what the same rows would have been with every column.
  asked.push({
    table,
    select: u.searchParams.get('select') ?? '*',
    // The lines of the drawn rows with no overview yet (live.ts's unsummarised): not the list.
    isBackfill: u.searchParams.get('overview') === 'is.null',
    offset,
    one,
    bytes: body.length,
    wholeBytes: JSON.stringify(one ? (whole[0] ?? null) : whole).length,
    at: Date.now() - t0,
  });
  return route.fulfill({
    status: one && !chunk[0] ? 406 : 200,
    contentType: 'application/json',
    // Exposed, as the database exposes it: the page is on another origin,
    // and a browser hides a header a cross-origin answer does not expose.
    headers: {
      'content-range': chunk.length
        ? `${offset}-${offset + chunk.length - 1}/${rows.length}`
        : `*/${rows.length}`,
      'access-control-expose-headers': 'content-range',
    },
    body,
  });
};

// ------------------------------------------------------------ the browser
const b = await chromium.launch();
// No chevron animation: it keeps the map busy, and the click's timing is the question here.
const page = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text().slice(0, 160));
});
await bareStyle(page);
await page.route(/\/rest\/v1\//, serve);
await page.route(/\/auth\/v1\//, (route) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
);
// The router has no road here; a gap it would fill stays a straight line.
await page.route(/router\.project-osrm\.org/, (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 'NoRoute', routes: [] }),
  }),
);
await page.addInitScript(countLongTasks);
await page.addInitScript(() => {
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});

const cdp = await startProfile(page);

let t0 = Date.now();
await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
const marks = {};
const mark = async (name, cond, timeoutMs, arg = null, everyMs = 100) => {
  const until = Date.now() + timeoutMs;
  for (;;) {
    if (await page.evaluate(cond, arg)) return (marks[name] = Date.now() - t0);
    if (Date.now() > until) return (marks[name] = null);
    await page.waitForTimeout(everyMs);
  }
};
const budgetMs = LINES_WITHIN_S * 1000 + 30_000;
await mark('map load', () => !!window.__map && window.__map.loaded(), budgetMs);
await mark(
  'routes in the source',
  async () => ((await window.__src('saved-routes'))?.features?.length ?? 0) > 0,
  budgetMs,
);
await mark(
  'hotspots in the source',
  async () => ((await window.__src('saved-stops'))?.features?.length ?? 0) > 0,
  budgetMs,
);
await mark(
  'lines on the screen',
  () =>
    !!window.__map?.getLayer('saved-routes-line') &&
    window.__map.queryRenderedFeatures({ layers: ['saved-routes-line'] }).length > 0,
  budgetMs,
);
await mark('idle', () => !!window.__map && window.__map.loaded(), 30_000);
await page.waitForTimeout(500);
const { profile } = await cdp.send('Profiler.stop');
const busy = await page.evaluate(() => Math.round(window.__long));
const routes = await page.evaluate(
  async () => (await window.__src('saved-routes'))?.features?.length ?? 0,
);
// A hotspot is a box and a label point in the source: count the ids.
const boxes = await page.evaluate(
  async () =>
    new Set(((await window.__src('saved-stops'))?.features ?? []).map((f) => f.properties?.id))
      .size,
);
const stretchesAtLoad = await page.evaluate(
  async () => (await window.__src('saved-routes-pass'))?.features?.length ?? 0,
);

const s = (ms) => (ms == null ? 'never' : `${(ms / 1000).toFixed(1)} s`);
const sent = asked.reduce((a, r) => a + r.bytes, 0);
const byTable = {};
for (const r of asked) byTable[r.table] = (byTable[r.table] ?? 0) + 1;
console.log(
  `  ${asked.length} request(s), ${mb(sent)} sent: ${Object.entries(byTable)
    .map(([k, n]) => `${k} ×${n}`)
    .join(', ')}`,
);
// PARA_SCALE_DEBUG=1 lists every request: table, select, offset, bytes, when.
if (process.env.PARA_SCALE_DEBUG)
  for (const r of asked)
    console.log(
      `    ${r.at.toString().padStart(6)} ms  ${r.table} offset ${r.offset} ${r.one ? 'one ' : ''}${mb(r.bytes)}  select ${r.select.slice(0, 50)}`,
    );
console.log(
  `  map load ${s(marks['map load'])}; routes in the source ${s(marks['routes in the source'])}; hotspots ${s(marks['hotspots in the source'])}; idle ${s(marks.idle)}\n`,
);
// The published map may hold a way not drawn yet (a slot): it has no line to draw.
const drawn = variants.filter((v) => v.shape).length;
check('every drawn direction reached the map', routes === drawn, `${routes} of ${drawn}`);
check('every hotspot reached the map', boxes === stops.length, `${boxes} of ${stops.length}`);
check(
  'no orange stretch is worked out at load: none is lit',
  stretchesAtLoad === 0,
  `${stretchesAtLoad} stretch(es)`,
);
check(
  `the first line is on the screen within ${LINES_WITHIN_S} s`,
  marks['lines on the screen'] != null && marks['lines on the screen'] <= LINES_WITHIN_S * 1000,
  s(marks['lines on the screen']),
);
check(
  `the main thread is busy under ${BUSY_WITHIN_S} s while opening`,
  busy <= BUSY_WITHIN_S * 1000,
  `${(busy / 1000).toFixed(1)} s in long tasks`,
);

// What was asked for: the list without its drawings or its lines, and the
// pages together.
const lists = asked.filter((r) => r.table === 'route_variant' && !r.one && !r.isBackfill);
const drawingsInList = lists.filter((r) => {
  const cols = columnsOf(r.select);
  return (
    !cols || cols.includes('control_points') || cols.includes('segments') || cols.includes('shape')
  );
});
check(
  'the list of directions asks for no drawings and no full lines, only overviews',
  lists.length > 0 &&
    drawingsInList.length === 0 &&
    lists.every((r) => columnsOf(r.select).includes('overview')),
  `${lists.length} list request(s); select "${lists[0]?.select.slice(0, 60)}…"`,
);
const listBytes = lists.reduce((a, r) => a + r.bytes, 0);
const wholeBytes = lists.reduce((a, r) => a + r.wholeBytes, 0);
// The drawing is about half of a row and the line most of the rest: the list
// of overviews is a small part of the rows as the database keeps them.
check(
  'the list is under a sixth of the rows as the database keeps them',
  listBytes < wholeBytes / 6,
  `${mb(listBytes)} for ${lists.length} request(s), the same rows whole ${mb(wholeBytes)}`,
);
// The links table: after its first page answers, the rest are asked for at
// once. One load (load-once.ts, 2026-10-05; two in development before, the
// first page of each preceded by more than a moment), and room for two.
const linkPages = asked.filter((r) => r.table === 'route_stop');
const pages = Math.ceil(links.length / 1000);
const gaps = linkPages.slice(1).map((r, i) => r.at - linkPages[i].at);
const together = gaps.filter((g) => g < 250).length;
check(
  `the links table's ${pages} pages are asked for together after the first`,
  linkPages.length >= pages && together >= pages - 2,
  `${linkPages.length} request(s); gaps ${gaps.map((g) => `${g}`).join(' ')} ms`,
);

// A click on a line at zoom 14: how long until its route is lit. The line is
// the first drawn jeepney line in the index: the budgets below are set for a
// jeepney line, and the first line of all may be anything (a 78 km
// point-to-point bus line's drawing alone is 0.3 MB).
const jeepneyIds = new Set(
  m.variants.filter((x) => x.route?.mode === 'jeepney').map((x) => `${x.id}-0`),
);
const isLong = (x) => x.shape && x.shape.coordinates.length > 40;
const v =
  variants.find((x) => jeepneyIds.has(x.id) && isLong(x)) ?? variants.find(isLong) ?? variants[0];
const mid = v.shape.coordinates[Math.floor(v.shape.coordinates.length / 2)];
await page.evaluate(
  ([c]) => {
    window.__map.jumpTo({ center: c, zoom: 14 });
  },
  [mid],
);
await page.waitForFunction(() => window.__map.loaded(), null, { timeout: 30000 });
await page.waitForTimeout(500);
const at = await page.evaluate(
  ([c]) => {
    const q = window.__map.project(c);
    return [q.x, q.y];
  },
  [mid],
);
const canvas = await page.locator('canvas').first().boundingBox();
await page.evaluate(() => {
  window.__long = 0;
});
const tc = Date.now();
await page.mouse.click(canvas.x + at[0], canvas.y + at[1]);
// A tap lights the routes under it one way round; the other way stays at rest.
const sibs = variants.filter((x) => x.route_id === v.route_id).map((x) => x.id);
const lit = await mark(
  'lit',
  (ids) => ids.some((id) => !!window.__map.getFeatureState({ source: 'saved-routes', id }).lit),
  LIT_WITHIN_S * 1000 + 15_000,
  sibs,
  10,
);
const litMs = lit == null ? null : Date.now() - tc;
const busyClick = await page.evaluate(() => Math.round(window.__long));
check(
  `a click on a line lights its route within ${LIT_WITHIN_S} s`,
  litMs != null && litMs <= LIT_WITHIN_S * 1000,
  `${litMs == null ? 'never' : `${litMs} ms`}; ${busyClick} ms in long tasks`,
);
// And the lit line's full line is read on its own, its stretches worked out on it.
await mark(
  'stretches after the click',
  async () => ((await window.__src('saved-routes-pass'))?.features?.length ?? 0) > 0,
  LIT_WITHIN_S * 1000 + 5_000,
);
const lineReads = asked.filter(
  (r) => r.table === 'route_variant' && r.one && columnsOf(r.select)?.join() === 'shape',
);
check(
  'the lit line is read in full, on its own, and its orange stretches worked out',
  marks['stretches after the click'] != null &&
    lineReads.length > 0 &&
    lineReads.every((r) => r.bytes < 200_000),
  `${lineReads.length} line read(s); stretches ${s(marks['stretches after the click'])}`,
);

// Following a line while drawing reads that line's drawing, once, for it alone.
await page.evaluate(() => localStorage.clear());
const start = v.shape.coordinates[Math.floor(v.shape.coordinates.length / 2) - 8];
await page.evaluate((d) => localStorage.setItem('para.draft.v1', JSON.stringify(d)), {
  controlPoints: [start],
  segments: [],
  target: { routeId: null, variantId: null },
  area: null,
  borrow: null,
  join: null,
});
asked.length = 0;
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, {
  timeout: budgetMs,
});
await mark(
  'routes again',
  async () => ((await window.__src('saved-routes'))?.features?.length ?? 0) > 0,
  budgetMs,
);
await page.evaluate(
  ([c]) => {
    window.__map.jumpTo({ center: c, zoom: 16 });
  },
  [mid],
);
await page.waitForFunction(() => window.__map.loaded(), null, { timeout: 30000 });
await page.waitForTimeout(500);
// At street zoom the map reads the full lines of the directions in view, at its 'idle'
// (use-saved-routes.ts, readInView): about twenty one-row reads of "shape". They are the view's,
// not the follow's, so the count below starts once they are in. On a slow runner 'idle' came
// after the half second above, and those reads were counted as the follow's.
await page.evaluate(
  () =>
    new Promise((resolve) => {
      window.__map.once('idle', resolve);
      window.__map.triggerRepaint();
    }),
);
// Then until half a second passes with no new request: the last of them answered.
for (let seen = -1, end = Date.now() + 15_000; seen !== asked.length && Date.now() < end;) {
  seen = asked.length;
  await page.waitForTimeout(500);
}
const at2 = await page.evaluate(
  ([c]) => {
    const q = window.__map.project(c);
    return [q.x, q.y];
  },
  [mid],
);
const oneRow = () => asked.filter((r) => r.table === 'route_variant' && r.one);
const before = oneRow().length;
await page.mouse.click(canvas.x + at2[0], canvas.y + at2[1], { button: 'right' });
const until = Date.now() + 15_000;
while (Date.now() < until) {
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null'));
  if (d?.borrow) break;
  await page.waitForTimeout(100);
}
const draft = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null'),
);
// Every one-row read of a direction since the right-click: the follow's must
// be its drawing and nothing more, and there must be just that one.
const drawingReads = oneRow().slice(before);
check(
  'following a line reads its drawing, one small request for that line',
  drawingReads.length === 1 &&
    drawingReads.every(
      (r) => r.bytes < 200_000 && /control_points/.test(r.select) && !/\*/.test(r.select),
    ),
  `${drawingReads.length} read(s); ${drawingReads.map((r) => `${mb(r.bytes)} "${r.select}"`).join(', ')}`,
);
check(
  'and the drawing follows that line to its end',
  !!draft?.borrow && (draft.controlPoints?.length ?? 0) > 2,
  `borrows ${draft?.borrow?.variantId?.slice(0, 12) ?? 'nothing'}, ${draft?.controlPoints?.length ?? 0} points`,
);

// ------------------------------------ the Contributors map, 1,000 uploads
// A fake reader (lib/fake-studio-db.mjs) holds 1,000 made-up uploads spread over
// 85 days, a twentieth of them hidden, each with a line of 150 points. The
// reader never gives more than the newest 500 of a period (CONTRIBUTION_LIMIT),
// so the longest period is the cut one. The list and the map must agree on every
// answer, the filters must settle within FILTER_WITHIN_S, and panning the camera
// across the lot must leave the main thread free.
{
  const DAY = 86_400_000;
  const LIMIT = 500;
  const clock = Date.now();
  const uploads = Array.from({ length: 1000 }, (_, i) => {
    const [x, y] = [121.0 + (i % 40) * 0.004, 14.55 + Math.floor(i / 40) * 0.004];
    const received = clock - (i / 1000) * 85 * DAY - 60_000;
    return {
      id: `c1000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      contributor_id: `a0000000-0000-4000-8000-${String(i % 40).padStart(12, '0')}`,
      started_at: new Date(received - 3_600_000).toISOString(),
      ended_at: new Date(received - 1_800_000).toISOString(),
      received_at: new Date(received).toISOString(),
      vehicle: 'jeep',
      start_name: `Start ${i}`,
      end_name: `End ${i}`,
      description: null,
      distance_m: 3000,
      moving_s: 1500,
      standing_s: 200,
      lost_s: 0,
      point_count: 1800,
      line: {
        type: 'LineString',
        coordinates: Array.from({ length: 150 }, (_, k) => [
          x + k * 0.00002,
          y + Math.sin(k / 9) * 0.0008,
        ]),
      },
      west: x,
      south: y - 0.0008,
      east: x + 0.003,
      north: y + 0.0008,
      hidden_at: i % 20 === 7 ? new Date(received).toISOString() : null,
      hidden_note: null,
      consent_withdrawn_at: null,
      fare_php: null,
    };
  });
  const expected = (days, showHidden) =>
    Math.min(
      LIMIT,
      uploads.filter(
        (u) =>
          Date.parse(u.received_at) >= clock - days * DAY && (showHidden || u.hidden_at === null),
      ).length,
    );

  const ctx = await b.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const cpage = await ctx.newPage();
  cpage.on('pageerror', (e) => errors.push(String(e)));
  await bareStyle(cpage);
  await signInAsEditor(cpage);
  const reader = await fakeStudioDb(cpage, { contribution: uploads });
  await cpage.addInitScript(countLongTasks);

  const listed = () =>
    cpage.getByRole('list', { name: 'Recordings' }).getByRole('listitem').count();
  const drawn = () =>
    cpage.evaluate(async () => (await window.__src('studio-contributions'))?.features?.length ?? 0);
  /** Until the list and the map both hold `n` uploads: how long it took, or null. */
  const agree = async (n, ms) => {
    const from = Date.now();
    while (Date.now() - from < ms) {
      if ((await listed().catch(() => -1)) === n && (await drawn()) === n) return Date.now() - from;
      await cpage.waitForTimeout(100);
    }
    return null;
  };

  const from = Date.now();
  await cpage.goto(`${BASE}/studio/?map=contributors`, { waitUntil: 'load' });
  const opened = await agree(expected(30, false), CONTRIBUTORS_WITHIN_S * 1000 + 30_000);
  const sinceStart = Date.now() - from;
  check(
    `the Contributors map opens within ${CONTRIBUTORS_WITHIN_S} s, its list and its lines the same ${expected(30, false)} recordings`,
    opened !== null && sinceStart < CONTRIBUTORS_WITHIN_S * 1000,
    `${s(sinceStart)}; ${await listed()} listed, ${await drawn()} on the map`,
  );
  const asked = reader.log.filter((r) => r.table === 'contribution' && r.method === 'GET');
  check(
    'it asked for a slice, never the whole table: one period, the newest 501 at most, no point read',
    asked.length >= 1 &&
      asked.every((r) => /received_at=gte\./.test(r.query) && /limit=501/.test(r.query)) &&
      !reader.log.some((r) => r.table === 'point_batch'),
    asked[0]?.query.slice(0, 120),
  );

  // Each choice: the period, and Hidden.
  const choose = async (days, showHidden) => {
    await filterRecordings(cpage, 'Received in', `Last ${days} days`);
    const hidden = cpage.getByRole('switch', { name: 'Hidden' });
    if (((await hidden.getAttribute('aria-checked')) === 'true') !== showHidden)
      await hidden.click();
    const took = await agree(expected(days, showHidden), FILTER_WITHIN_S * 1000 + 5_000);
    return took;
  };
  for (const [days, showHidden] of [
    [90, false],
    [7, false],
    [90, true],
    [30, true],
  ]) {
    const n = expected(days, showHidden);
    const took = await choose(days, showHidden);
    check(
      `${days} days${showHidden ? ' with hidden' : ''}: the list and the map agree on ${n}${n === LIMIT ? ' (the cut)' : ''} within ${FILTER_WITHIN_S} s`,
      took !== null && took < FILTER_WITHIN_S * 1000,
      took === null ? `${await listed()} listed, ${await drawn()} on the map` : s(took),
    );
  }
  await choose(90, false);
  check(
    'the cut says so: the newest 500 of the period',
    (await cpage.locator('body').innerText()).includes(
      `The newest ${LIMIT} recordings of the last 90 days`,
    ),
  );

  // Panning across the lot, a step at a time: with the uploads, then with their layers hidden.
  const busySoFar = await busyReader(cpage);
  const pan = async () => {
    await cpage.waitForTimeout(500);
    const before = await busySoFar();
    for (let i = 0; i < 20; i++) {
      await cpage.evaluate((k) => {
        window.__map.jumpTo({
          center: [121.0 + (k % 20) * 0.007, 14.55 + (k % 9) * 0.01],
          zoom: 13 + (k % 4),
        });
      }, i);
      await cpage.waitForTimeout(40);
    }
    await cpage.waitForTimeout(500);
    return (await busySoFar()) - before;
  };
  // The first pan isn't counted: it loads and draws what the later ones find ready.
  await pan();
  const withUploads = await pan();
  await cpage.evaluate(() => {
    for (const layer of window.__map.getStyle().layers)
      if (layer.id.startsWith('studio-contribution'))
        window.__map.setLayoutProperty(layer.id, 'visibility', 'none');
  });
  const bare = await pan();
  check(
    `panning and zooming across 500 drawn uploads keeps the page busy under ${PAN_COST_FACTOR}× as long as the bare map's pan`,
    withUploads < bare * PAN_COST_FACTOR,
    `${Math.round(withUploads)} ms with them, ${Math.round(bare)} ms without`,
  );
  await ctx.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

whereItWent(profile);

await b.close();
tally();
