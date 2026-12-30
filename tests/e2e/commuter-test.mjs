// The public map at /, on whatever the published index (public/data/index.v6.json)
// holds today. The dev server serves that file straight from the working
// tree, committed or not — so a passing run here says nothing about whether
// the file was committed; `git status` does.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/commuter-test.mjs
//
// Everything asserted here is read from the map itself first — source
// features, layer order — and only then checked for internal consistency. Nothing is hard-coded about which or
// how many routes/hotspots exist, what they are named, or which vertex
// lands where; a check that needs a shape the data doesn't happen to have
// today (e.g. a route line passing through a hotspot) SKIPs instead of
// failing. Covers: the read-only public page carries none of the studio's
// buttons or sign-in text, ships no draw-* (editor) layers, writes nothing
// to localStorage, never calls the OSRM route snapper or the database (it
// reads the published /data/index.v6.json, once), and tapping a route vs. a
// hotspot — including one hotspot with a route drawn through it — opens the
// right card with the right content (a hotspot's only in a build with
// VITE_HOTSPOT_TAPS; without, a tap on a box opens no place's card); and,
// since 2026-10-04, that the end circles' GL program is compiled before any
// tap and a trip's tap compiles none (since 2026-10-05 asked of it as the
// first tap of a page of its own), and that the map is made on the busiest spot at about 1 km,
// and stays there.
import { readFileSync } from 'node:fs';

import { chromium } from 'playwright';
import {
  BASE,
  cardsSettled,
  harness,
  mapIdle,
  nodeFetch,
  recordFailedLoads,
  tripBack,
  until,
  waitForSource,
} from './lib/harness.mjs';
import { openingCamera, routeFitted } from './lib/framing.mjs';
import { checkLocationLabels } from './lib/location-labels.mjs';
import { checkStationEntrances } from './lib/station-entrances.mjs';
import { centroidOf, pointInPolygon } from './lib/geo.mjs';
import {
  colourOf,
  endRings,
  lookReaders,
  paintNow,
  programsAtRest,
  programsSince,
  rideLook,
  ringVar,
  ringed,
} from './lib/looks.mjs';

// None skipped on today's published map, in any of the three parts (CI on
// staging, 2026-10-28): a skip now is a check that stopped proving anything.
const { check, skip, tally } = harness({ knownSkips: [] });

// COMMUTER_PART=k/n runs part k of n, so CI can run the parts side by side:
// every part opens the map and runs sections 1, 2 and 5; section 3's
// hotspots are dealt out among the parts; sections 4 to 4b, 6 and 7, run once,
// are the last part's. Unset, one part runs it all.
const [PART, PARTS] = (process.env.COMMUTER_PART || '1/1').split('/').map(Number);
if (!(PARTS >= 1 && PART >= 1 && PART <= PARTS))
  throw new Error(`COMMUTER_PART is k/n with 1 ≤ k ≤ n, not "${process.env.COMMUTER_PART}"`);
/** Whether this part runs the sections that run once (4 to 4b, 6 and 7): the last part. */
const RUNS_ONE_OFFS = PART === PARTS;
/**
 * The sections that run once, in hotspots' worth of time: about 115 s against
 * about 15 s a hotspot on a runner (CI, 2026-11-16). The last part starts with
 * them, so it is dealt that many fewer hotspots and the parts end together.
 */
const ONE_OFFS_IN_HOTSPOTS = 8;
/** Section 3's hotspot `i` (of `count`) goes to the least loaded part so far, in order. */
const partOfHotspot = (count) => {
  const load = Array.from({ length: PARTS }, (_, k) =>
    k === PARTS - 1 && PARTS > 1 ? ONE_OFFS_IN_HOTSPOTS : 0,
  );
  return Array.from({ length: count }, () => {
    const k = load.indexOf(Math.min(...load));
    load[k]++;
    return k + 1;
  });
};

// ------------------------------------------------------------------ geometry
// A handful of "probably inside" guesses for a ring (point-in-polygon itself
// is lib/geo.mjs's), computed here in Node rather than hard-coded, since we
// do not know the shape of today's hotspots ahead of time.
const interiorCandidates = (ring) => {
  const c = centroidOf(ring);
  const uniq = ring.filter((v, i) => i === 0 || v[0] !== ring[i - 1][0] || v[1] !== ring[i - 1][1]);
  const pts = [c];
  for (const v of uniq) pts.push([c[0] + (v[0] - c[0]) * 0.5, c[1] + (v[1] - c[1]) * 0.5]);
  for (let i = 0; i < uniq.length; i++) {
    const a = uniq[i],
      b = uniq[(i + 1) % uniq.length];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    pts.push([c[0] + (mid[0] - c[0]) * 0.75, c[1] + (mid[1] - c[1]) * 0.75]);
  }
  // A thin curved strip hugging a road (Quezon City Hall's) has its centre
  // off the strip: halfway between two of its corners lands on it instead.
  // Only points truly inside count since one tap is one thing (2026-09-30):
  // a point just off a box beside a line is the line's.
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 2; j < uniq.length; j++)
      pts.push([(uniq[i][0] + uniq[j][0]) / 2, (uniq[i][1] + uniq[j][1]) / 2]);
  }
  return pts.filter((p) => pointInPolygon(p, ring)).slice(0, 8);
};
const findVertexInsideAnyHotspot = (routeLines, polys) => {
  for (const coords of routeLines) {
    for (const c of coords) {
      for (const p of polys) if (pointInPolygon(c, p.ring)) return { point: c, hotspot: p };
    }
  }
  return null;
};
// Metres from a point to a line, on a flat patch of Metro Manila.
const metresToLine = (p, coords) => {
  const k = 111320;
  const toM = (a, b) => [(a[0] - b[0]) * k * Math.cos((b[1] * Math.PI) / 180), (a[1] - b[1]) * k];
  let best = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const ap = toM(p, coords[i - 1]);
    const ab = toM(coords[i], coords[i - 1]);
    const t = Math.max(
      0,
      Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / (ab[0] ** 2 + ab[1] ** 2 || 1)),
    );
    best = Math.min(best, Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1]));
  }
  return best;
};
// A route vertex a finger's width clear of every box (~110 m, so no box edge
// falls inside the tap) and 30 m clear of every other route's line (the tap
// takes ±20 px, ~24 m at zoom 17), so the tap means this route alone. Where
// two routes share a road — Tala's, since 2026-09-25 — the app rightly asks
// which, and that is 4a's check, not this one's. The vertex is one of `among`'s, any route's unless given.
const findVertexOutsideHotspots = (routes, polys, among = routes) => {
  const clear = 0.001;
  for (const r of among) {
    const others = routes.filter((o) => o.routeId !== r.routeId);
    for (const c of r.coords) {
      const nearBox = polys.some((p) =>
        p.ring.some((v) => Math.hypot(v[0] - c[0], v[1] - c[1]) < clear),
      );
      if (nearBox) continue;
      if (others.some((o) => metresToLine(c, o.coords) < 30)) continue;
      return c;
    }
  }
  return null;
};
// A route vertex outside every box where another route runs within 3 m: a
// road two routes share, where one tap lists them both. Neither is a loop
// (`loopRouteIds`): a loop's card marks no ends until its trip is opened, and
// 4a checks the ends a picked card's routes are ringed in.
const findSharedVertexOutsideHotspots = (routes, polys, loopRouteIds = new Set()) => {
  const twoEnded = routes.filter((r) => !loopRouteIds.has(r.routeId));
  for (const r of twoEnded) {
    const others = twoEnded.filter((o) => o.routeId !== r.routeId);
    for (const c of r.coords) {
      if (polys.some((p) => pointInPolygon(c, p.ring))) continue;
      if (others.some((o) => metresToLine(c, o.coords) < 3)) return c;
    }
  }
  return null;
};
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
await nodeFetch(page);
await page.addInitScript(() => {
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});
await page.addInitScript(lookReaders);
// The map from its making (window.__mapEarly, MapView, in dev): the camera
// it was made at, the camera at its 'load', and how many times it has moved.
await page.addInitScript(() => {
  let early = null;
  const cam = (m) => ({
    lng: m.getCenter().lng,
    lat: m.getCenter().lat,
    zoom: m.getZoom(),
    bearing: m.getBearing(),
    pitch: m.getPitch(),
  });
  window.__opening = { made: null, atLoad: null, moves: 0 };
  Object.defineProperty(window, '__mapEarly', {
    configurable: true,
    get: () => early,
    set(m) {
      early = m;
      window.__opening.made = cam(m);
      m.on('movestart', () => window.__opening.moves++);
      m.once('load', () => {
        window.__opening.atLoad = cam(m);
      });
    },
  });
});
const errors = [];
// Beside the errors: what failed to load, so a "Failed to load resource" names its URL.
const failedLoads = [];
recordFailedLoads(page, failedLoads);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 160));
});
let osrmHit = false;
let supabaseHit = false;
let entrancesAsked = 0;
const mapFileStatuses = [];
page.on('request', (req) => {
  if (/router\.project-osrm\.org/.test(req.url())) osrmHit = true;
  if (/\.supabase\.co/.test(req.url())) supabaseHit = true;
  if (/entry-point-layer|station-entrances/.test(req.url())) entrancesAsked += 1;
});
// Responses, not requests: a 404 is a request too, and would count as a load.
// The pick checks read the file again for their sums, marked so as not to count.
page.on('response', (res) => {
  if (/\/data\/index\.v6\.json/.test(res.url()) && !res.request().headers()['x-para-test'])
    mapFileStatuses.push(res.status());
});

// Every card closed: a place's card by its ✕, a trip and the route list, which have none (the
// owner, 2026-11-21), by Escape, a trip back to what it was opened from and the list closed.
// Each step waits for what is open to change, not for the clock: a close can leave as many
// layers open as before (a trip closes back onto its place's card), so it is what is open that
// is compared, not how many.
const OPEN_LAYERS = '[data-testid="card"]:not([hidden]), [data-testid="chooser"]:not([hidden])';
const openLayers = () =>
  page.evaluate(
    (q) =>
      [...document.querySelectorAll(q)]
        .map(
          (e) =>
            `${e.dataset.testid}:${['trip', 'card-place']
              .filter((id) => e.querySelector(`[data-testid="${id}"]`))
              .join('+')}`,
        )
        .join(','),
    OPEN_LAYERS,
  );
const closeCard = async () => {
  for (let i = 0; i < 4; i++) {
    const was = await openLayers();
    if (was === '') return;
    const close = page
      .locator('[data-testid="card"]:not([hidden])')
      .getByRole('button', { name: 'Close' });
    if ((await close.count()) > 0)
      await close
        .first()
        .click()
        .catch(() => {});
    else await page.keyboard.press('Escape');
    // A close that changes nothing is tried again, as many times as before; the check after the
    // close reads what stayed open.
    await until(openLayers, (now) => now !== was, 3000);
  }
};
// A trip left as the commuter leaves it: the back button, to what it was opened from.
const leaveTrip = () => tripBack(page).click();
const cardKind = async () => {
  const el = page.locator('[data-testid="card"]');
  if ((await el.count()) === 0) return { kind: 'none', text: '' };
  const text = await el.first().innerText();
  // A hotspot's card is the owner's HintuanCard since 2026-09-30: its place, a row per box.
  if ((await el.first().locator('[data-testid="card-place"]').count()) > 0)
    return { kind: 'hotspot', text };
  // A route's card is the owner's trip card since 2026-09-29: its ends, then its tiles and stops,
  // whose code comes in a chunk of its own, a moment after the card when not yet fetched
  // (trip-detail.tsx): waited for, not read once.
  if ((await el.first().locator('[data-testid="trip-ends"]').count()) > 0) {
    const trip = el.first().locator('[data-testid="trip"]').first();
    const hasTrip = await trip.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false,
    );
    if (hasTrip) return { kind: 'route', text: await el.first().innerText() };
  }
  if ((await el.first().locator('[data-testid="trip"]').count()) > 0)
    return { kind: 'route', text };
  return { kind: 'unknown', text };
};
// The waits below are on what the next line reads, not the clock. One that
// runs out throws, naming what never came: the run fails there, loudly.
const ANY_CARD = '[data-testid="card"], [data-testid="chooser"]';
/** Once something matches `selector`: what a tap opens. */
const shows = (selector = ANY_CARD, ms = 3000) =>
  page
    .waitForFunction((q) => !!document.querySelector(q), selector, { timeout: ms })
    .catch(() => {
      throw new Error(`shows: nothing matched ${selector} within ${ms} ms`);
    });
/** Once nothing matches `selector`: what a close shuts. */
const hides = (selector, ms = 3000) =>
  page
    .waitForFunction((q) => !document.querySelector(q), selector, { timeout: ms })
    .catch(() => {
      throw new Error(`hides: ${selector} still there after ${ms} ms`);
    });
/**
 * Whether something comes to match `selector` within `ms`: for a tap that may
 * rightly open nothing (a point in a box the finger misses), where the code
 * after it decides what that means.
 */
const appears = (selector = ANY_CARD, ms = 3000) =>
  page
    .waitForFunction((q) => !!document.querySelector(q), selector, { timeout: ms })
    .then(
      () => true,
      () => false,
    );
/** Once `locator`'s data-state reads `state`: a card or a row picked, or let go. */
const inState = (locator, state, ms = 3000) =>
  until(
    () => locator.getAttribute('data-state'),
    (s) => s === state,
    ms,
  );
/** Once a SWITCH's data-back has turned from `was`: the routes turned round. */
const turned = (locator, was, ms = 3000) =>
  until(
    () => locator.getAttribute('data-back'),
    (b) => b !== was,
    ms,
  );
const TRIP_UP = '[data-testid="card"]:not([hidden]) [data-testid="trip"]';
const PLACE_UP = '[data-testid="card"]:not([hidden]) [data-testid="card-place"]';

await page.goto(`${BASE}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
await waitForSource(page, 'saved-stops');
await mapIdle(page);
// A build without hotspot taps (VITE_HOTSPOT_TAPS) reads a tap on a box as the route's under it or
// the empty map's, so no place's card opens from the map; the page's root says which.
const isHotspotTapOn = (await page.locator('[data-hotspot-taps="on"]').count()) > 0;

// 0. The map is made on its opening view: with no place for the commuter, the busiest spot (the
// hotspot linked to the most routes) at about 1 km on the scale bar, zoom 12.89; nothing frames
// the routes after. phone-test holds the same at a phone's size.
{
  const want = await openingCamera(page);
  const { opening, now } = await page.evaluate(() => {
    const m = window.__map;
    return {
      opening: window.__opening,
      now: {
        lng: m.getCenter().lng,
        lat: m.getCenter().lat,
        zoom: m.getZoom(),
        bearing: m.getBearing(),
        pitch: m.getPitch(),
      },
    };
  });
  const same = (a, b) =>
    !!a &&
    !!b &&
    ['lng', 'lat', 'zoom', 'bearing', 'pitch'].every((k) => Math.abs(a[k] - b[k]) < 1e-7);
  const show = (c) =>
    c ? `${c.lng.toFixed(5)},${c.lat.toFixed(5)} z${c.zoom.toFixed(4)}` : 'none';
  check(
    'the map is made on the busiest spot at about 1 km: zoom 12.89, the scale bar at 500 m',
    same(opening.made, want),
    `made at ${show(opening.made)}; the busiest spot ${show(want)}`,
  );
  check(
    "  and stays there: the same camera at its 'load' and at rest, never moved since",
    same(opening.atLoad, want) && same(now, want) && opening.moves === 0,
    `at 'load' ${show(opening.atLoad)}, now ${show(now)}; ${opening.moves} move(s)`,
  );
}

// 1. No editor chrome on the public map.
check(
  'no + New button',
  (await page.getByRole('button', { name: 'New route, terminal or hintuan' }).count()) === 0,
);
check('no Done button', (await page.getByRole('button', { name: 'Done' }).count()) === 0);
check('no "Sign in" text or button', (await page.getByText('Sign in').count()) === 0);
check('no "Sign out" text or button', (await page.getByText('Sign out').count()) === 0);
check('no "Password" text or button', (await page.getByText('Password').count()) === 0);
// Nor anything the owner found annoying for users (2026-09-29): no count of
// routes and hotspots in a corner, no +, − or compass.
check(
  'no count pill ("4 routes · 14 hotspots")',
  (await page.getByText(/^\d+ routes?\b/).count()) === 0,
);
check(
  'no +, − or compass buttons',
  (await page
    .locator('.maplibregl-ctrl-zoom-in, .maplibregl-ctrl-zoom-out, .maplibregl-ctrl-compass')
    .count()) === 0,
);

// 2. Read the map's own data before asserting anything about it.
// The owner's two looks for the lines (2026-09-29): every one opaque in
// Map/RouteLine/surface-default, the lit ones drawn over them in
// …/surface-selected, and no layer shading a line. The hexes are
// map-colours.ts's, read from the dev server; a server that cannot serve it
// is held to two different colours.
const MAP = await page.evaluate(async () => {
  try {
    return (await import('/src/design-system/foundation/map-colours.ts')).MAP_COLOURS;
  } catch {
    return null;
  }
});
/** The directions lit on the map now. */
const litNow = async () => (await page.evaluate(() => window.__lit('saved-routes'))) ?? [];
/** The directions a RouteCard's rows open, as the card names them. */
const cardDirections = (card) =>
  card
    .locator('button[data-testid$="-item"]')
    .evaluateAll((els) => els.map((e) => e.dataset.direction));
const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));
const twoLooks = (p, lit = MAP?.['Map/RouteLine/surface-selected']) =>
  !!p &&
  p.shaded.length === 0 &&
  (MAP
    ? p.rest === MAP['Map/RouteLine/surface-default'] && p.lit === lit
    : !!p.rest && p.rest !== p.lit);

// What is lit wears the colour of the card it answers — a picked RouteCard's,
// an open trip's — its chevrons in the card's words' colour and its end
// circles ringed in the line's; with no card picked, the selected blue (the
// owner's ask, 2026-09-29). The looks are livery-line.ts's, read from the dev
// server; a server that cannot serve it skips the colour.
const LOOKS = await page.evaluate(async () => {
  try {
    const m = await import('/src/features/routes/map/livery-line.ts');
    return { byLivery: m.LIVERY_LINE, lit: m.LIT_LINE };
  } catch {
    return null;
  }
});
/** Whether the lit line wears `want` (a LineLook), chevrons too; true when the looks cannot be read. */
const wears = (seen, want) =>
  !LOOKS || (!!want && seen.line === want.line && seen.arrow === want.arrow);
/** Whether the unsigned end circles ring in `livery`'s surface, or the selected blue for null, and the signed ones in Start's green or End's red (EndTitles), as the page computes them. */
const endsWear = async (livery) => {
  const rings = await endRings(page);
  const want = await colourOf(page, ringVar(livery));
  return {
    ok: ringed(rings, want),
    detail: `${rings.circles} circle(s), ${rings.signed} signed (in their sign's colour: ${rings.signsWorn}), the rest ringed ${rings.rings.join(', ') || 'none'}${rings.paledRings.length ? `, paled ${rings.paledRings.join(', ')}` : ''} (asked ${want})`,
  };
};

const snapshot = await page.evaluate(async () => {
  const m = window.__map;
  const hotspotsFC = await window.__src('saved-stops');
  const routesFC = await window.__src('saved-routes');
  const polyFeatures = (hotspotsFC?.features ?? []).filter((f) => f.geometry.type === 'Polygon');
  const pointFeatures = (hotspotsFC?.features ?? []).filter((f) => f.geometry.type === 'Point');
  const order = m.getStyle().layers.map((l) => l.id);
  return {
    polys: polyFeatures.map((f) => ({
      id: f.properties.id,
      kind: f.properties.kind,
      name: f.properties.name,
      ring: f.geometry.coordinates[0],
    })),
    labelCount: pointFeatures.length,
    labelledIds: pointFeatures.flatMap((f) => String(f.properties.ids).split(',')),
    routeLines: (routesFC?.features ?? []).map((f) => f.geometry.coordinates),
    routes: (routesFC?.features ?? []).map((f) => ({
      routeId: f.properties.routeId,
      coords: f.geometry.coordinates,
    })),
    routeCount: routesFC?.features?.length ?? 0,
    order,
  };
});

// One label per hintuan, not per box: a box on each side of the road shares
// one (labelGroups, 2026-09-28). So every box is named by exactly one label.
const labelled = snapshot.labelledIds;
check(
  'every hotspot polygon is named by exactly one label point, and at least one exists',
  snapshot.polys.length > 0 &&
    labelled.length === snapshot.polys.length &&
    new Set(labelled).size === labelled.length &&
    snapshot.polys.every((p) => labelled.includes(p.id)),
  `${snapshot.polys.length} polygons, ${snapshot.labelCount} labels naming ${labelled.length} boxes`,
);

const fillIdx = snapshot.order.indexOf('saved-stops-fill');
const outlineIdx = snapshot.order.indexOf('saved-stops-outline');
const labelIdx = snapshot.order.indexOf('saved-stops-label');
const hintuanLabelIdx = snapshot.order.indexOf('saved-stops-label-hintuan');
const casingIdx = snapshot.order.indexOf('saved-routes-casing');
const hitIdx = snapshot.order.indexOf('saved-routes-hit');
check(
  'hotspot fill + outline sit BELOW the route casing',
  fillIdx >= 0 &&
    outlineIdx >= 0 &&
    casingIdx >= 0 &&
    fillIdx < casingIdx &&
    outlineIdx < casingIdx,
  `fill ${fillIdx} outline ${outlineIdx} casing ${casingIdx}`,
);
check(
  'hotspot labels, terminals and hintuans, sit ABOVE the route hit layer',
  labelIdx >= 0 &&
    hintuanLabelIdx >= 0 &&
    hitIdx >= 0 &&
    labelIdx > hitIdx &&
    hintuanLabelIdx > hitIdx,
  `terminal labels ${labelIdx}, hintuan labels ${hintuanLabelIdx}, hit ${hitIdx}`,
);
// Hotspot names only close in, terminals' and hintuans' alike: from the moment
// the scale bar first reads 300 m, its width under 500 m, zoom 13.89, so none
// is drawn at 13.5 and some are at 14.2.
const namesAt = (zoom) =>
  page.evaluate(async (zoom) => {
    const m = window.__map;
    const pt = (await window.__src('saved-stops')).features.find(
      (f) => f.geometry.type === 'Point',
    );
    m.jumpTo({ center: pt.geometry.coordinates, zoom });
    await new Promise((r) => {
      m.once('idle', r);
      setTimeout(r, 4000);
    });
    await new Promise((r) => setTimeout(r, 400));
    return new Set(
      m
        .queryRenderedFeatures({ layers: ['saved-stops-label', 'saved-stops-label-hintuan'] })
        .map((f) => f.properties.name),
    ).size;
  }, zoom);
const [namesFar, namesNear] = [await namesAt(13.5), await namesAt(14.2)];
check(
  'hotspot names only close in: none at zoom 13.5, some at 14.2',
  namesFar === 0 && namesNear > 0,
  `${namesFar} at 13.5, ${namesNear} at 14.2`,
);
const drawLayers = snapshot.order.filter((id) => id.startsWith('draw-'));
check(
  'no editor (draw-*) layers on the public page',
  drawLayers.length === 0,
  drawLayers.join(', '),
);
// The lit layers' GL programs are compiled while the map is idle, before any
// tap, so the first tap that lights a route does not compile them as its
// card comes up (warm-programs.ts, the cheap-phone plan, step 3, 2026-10-04;
// the end circles' too, until they became DOM markers on 2026-10-12).
const atRest = await programsAtRest(page);
check(
  'at rest, before any tap, the warm-up has drawn its twins (warmPrograms)',
  atRest.warmed,
  `${atRest.keys.length} programs${atRest.warmed ? '' : `, no warm-up in ${atRest.ms / 1000} s`}`,
);

// 3. Tap each hotspot: fly to a point inside it, click, read the card. Without hotspot taps, the
// same tap opens no place's card, and what its card leads to is not reached from the map.
const hotspotParts = partOfHotspot(snapshot.polys.length);
const withEntrances = new Set(
  JSON.parse(readFileSync('public/data/index.v6.json', 'utf8'))
    .stops.filter((stop) => stop.entry_points?.length > 0)
    .map((stop) => stop.id),
);
if (!isHotspotTapOn)
  console.log(
    'SKIP  a tap on each hotspot opens its card, its RouteCards, counter, ⇄ and trips: hotspot taps are off in this build (VITE_HOTSPOT_TAPS)',
  );
for (const [i, p] of snapshot.polys.entries()) {
  if (hotspotParts[i] !== PART) continue;
  const desc = `${p.kind} #${i} "${p.name}"`;
  const candidates = interiorCandidates(p.ring);
  if (!isHotspotTapOn) {
    const [x, y] = candidates[0] ?? centroidOf(p.ring);
    await page.evaluate(
      ([cx, cy]) => {
        window.__map.jumpTo({ center: [cx, cy], zoom: 18 });
      },
      [x, y],
    );
    await mapIdle(page);
    const pt = await page.evaluate(
      ([cx, cy]) => {
        const q = window.__map.project([cx, cy]);
        return [q.x, q.y];
      },
      [x, y],
    );
    const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
    await page.mouse.click(box.x + pt[0], box.y + pt[1]);
    // A route under the box may rightly open its trip or the list: only a place's card is wrong.
    await appears(ANY_CARD, 1000);
    const state = await cardKind();
    check(
      `tap ${desc}, hotspot taps off: no place's card opens`,
      state.kind !== 'hotspot' && (await page.locator(PLACE_UP).count()) === 0,
      `card ${state.kind}`,
    );
    await closeCard();
    continue;
  }
  let opened = null;
  for (const [x, y] of candidates) {
    await page.evaluate(
      ([cx, cy]) => {
        window.__map.jumpTo({ center: [cx, cy], zoom: 18 });
      },
      [x, y],
    );
    await mapIdle(page);
    const pt = await page.evaluate(
      ([cx, cy]) => {
        const q = window.__map.project([cx, cy]);
        return [q.x, q.y];
      },
      [x, y],
    );
    const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
    await page.mouse.click(box.x + pt[0], box.y + pt[1]);
    // A point the finger misses opens nothing: the next one is tried.
    await appears();
    const chooser = page.locator('[data-testid="chooser"]');
    if ((await chooser.count()) > 0) {
      // Boxes side by side under this point: the list shows them, and its
      // row opens this box's card.
      const row = chooser
        .locator('button[data-testid="chooser-item"]')
        .filter({ hasText: p.name })
        .first();
      if ((await row.count()) > 0) {
        await row.click();
        await shows(PLACE_UP);
      }
    }
    const state = await cardKind();
    if (state.kind === 'hotspot') {
      // A station with an entrance marked shows its name first. Its entrances' words are fetched,
      // and its rows come with them, or before them after a second (entrances-when-marked.tsx).
      await appears('[data-testid="card"] [data-testid="card-box"]');
      if (withEntrances.has(p.id))
        await appears('[data-testid="card"] [data-testid="station-entrances"]');
      opened = (await cardKind()).text;
      break;
    }
    if (state.kind === 'route') await closeCard();
  }

  check(
    `tap ${desc} opens its hotspot card`,
    !!opened,
    opened ? '' : `no click point reached the card (tried ${candidates.length})`,
  );
  if (!opened) continue;

  check(`  card shows its own name`, opened.includes(p.name));
  // Its row among its place's, Selected — pressed in — and in its kind's
  // colour: sky for a terminal, green for a hintuan (the owner's 3854:12690).
  const own = await page.evaluate((id) => {
    const rows = [...document.querySelectorAll('[data-testid="card"] [data-testid="card-box"]')];
    const row = rows.find((r) => r.dataset.box === id);
    return {
      rows: rows.length,
      pressed: rows
        .filter((r) => r.getAttribute('aria-pressed') === 'true')
        .map((r) => r.dataset.box),
      kind: row?.dataset.kind ?? null,
    };
  }, p.id);
  check(
    `  its row Selected, the one pressed of its place's ${own.rows}, a ${p.kind}'s`,
    own.pressed.length === 1 && own.pressed[0] === p.id && own.kind === p.kind,
    JSON.stringify(own),
  );
  check(
    '  no Edit/Delete for a commuter',
    // The studio's buttons read "Edit route", "Edit terminal", "Edit hintuan" and "Delete".
    (await page
      .locator('[data-testid="card"]')
      .getByRole('button', { name: /^(Edit\b.*|Delete)$/ })
      .count()) === 0,
  );

  // The routes through here are the owner's RouteCards since 2026-09-29: a
  // card per place they leave from, in its colour, then → where it goes; ⇄
  // shows them the way back.
  const rows = page
    .locator('[data-testid="card"]')
    .locator('button[data-testid="card-item"]:enabled');
  const rowCount = await rows.count();
  if (rowCount > 0) {
    const cards = page.locator('[data-testid="card"]').locator('[data-testid="card-origin"]');
    const places = (await cards.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    const colours = await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-livery')));
    check(
      `  its routes are RouteCards, a card per place they leave from`,
      places.length > 0 && places.every((t) => t.length > 0) && colours.every((c) => !!c),
      places.map((t, i) => `${colours[i]}: ${t}`).join(' | '),
    );
    // The pesos left the cards with the owner's State set (2026-09-29): the
    // trip's Expected fare carries them.
    check(
      `  and no pesos on any card`,
      places.every((t) => !t.includes('₱')),
      places.join(' | '),
    );
    // The counter counts the head routes, a card each, not their tails (the
    // owner, 2026-10-01: "we're counting the head route only not tails").
    const counted = await page
      .locator('[data-testid="card"] [data-testid="card-count"]')
      .innerText();
    check(
      `  the counter counts the cards, not their rows`,
      Number(counted.match(/\d+/)?.[0]) === places.length,
      `${counted}; ${places.length} cards`,
    );
    // ⇄ only where both ways pass: a box passed one way only has nothing to flip to.
    const flip = page.locator('[data-testid="card-flip"]');
    check(
      `  and ⇄ offers the way back, or the box is passed one way only`,
      (await flip.count()) <= 1,
    );
    // A hotspot's cards light every route they show, the way round ⇄ has
    // them (the owner, 2026-09-29: "on hintuan it should light its routes");
    // a card or a row opens its trip straight away, and ‹ comes back to every
    // card, all lit (his "back to normal", the same day).
    const firstCard = cards.first();
    const name = firstCard.locator('[data-testid="card-select"]');
    const shownIds = (await cardDirections(page.locator('[data-testid="card"]').first())).filter(
      Boolean,
    );
    const litBefore = await litNow();
    check(
      `  every route its cards show is lit`,
      shownIds.length > 0 && sameIds(litBefore, shownIds),
      `${litBefore.length} lit, ${shownIds.length} shown`,
    );
    const view = () =>
      page.evaluate(() => {
        const m = window.__map;
        const c = m.getCenter();
        return { lng: c.lng, lat: c.lat, zoom: m.getZoom() };
      });
    const sameView = (a, b) =>
      Math.abs(a.zoom - b.zoom) < 0.01 &&
      Math.abs(a.lng - b.lng) < 1e-6 &&
      Math.abs(a.lat - b.lat) < 1e-6;
    const settled = () =>
      page.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 4000 }).catch(() => {});
    // Where the commuter had the camera as the card opened, before any tap:
    // where the trip's ‹ brings it back (the owner, 2026-10-02).
    await settled();
    const camHome = await view();
    // A RouteCard is one tap target on the public map (the owner's call in #1137): a tap off its
    // rows opens its first row's trip straight away, no card Selected on the way, and the map
    // lights that route alone.
    const firstRow = await rows.first().getAttribute('data-direction');
    const label = (await rows.first().innerText()).replace(/\s+/g, ' ').trim();
    await name.click();
    await shows(TRIP_UP);
    const after = await cardKind();
    const tripLit = await until(litNow, (lit) => sameIds(lit, [firstRow]));
    check(
      `  a tap on its first card opens its first row's trip straight away, lighting that route alone`,
      after.kind === 'route' &&
        (await page
          .locator('[data-testid="card"] [data-testid="card-origin"][data-state="selected"]')
          .count()) === 0 &&
        sameIds(tripLit, [firstRow]),
      `card "${label}" -> ${after.kind}; ${tripLit.length} lit`,
    );
    if (after.kind === 'route') {
      // In its card's colour, the hotspot's card kept behind it for its ‹
      // (the owner, 2026-09-29).
      const tripColour = await page
        .locator('[data-testid="trip"]')
        .first()
        .getAttribute('data-livery');
      check(
        `  in the colour of the card it was picked from`,
        tripColour === colours[0],
        `card ${colours[0]}, trip ${tripColour}`,
      );
      // The map lights only the trip: the hotspot goes dark under it, and ‹
      // lights it again (the owner, 2026-09-29).
      const hotspotsLit = async () =>
        (await page.evaluate(() => window.__lit('saved-stops'))) ?? [];
      const litUnder = await hotspotsLit();
      check(
        `  the hotspot is not lit under the trip`,
        !litUnder.includes(p.id),
        JSON.stringify(litUnder),
      );
      await leaveTrip();
      await shows(PLACE_UP);
      const again = await until(cardKind, (card) => card.text === opened);
      const litAgain = await until(hotspotsLit, (lit) => lit.includes(p.id));
      check(
        `  the back button on the trip goes back to the hotspot's card, lit again`,
        again.kind === 'hotspot' && again.text === opened && litAgain.includes(p.id),
        `card ${again.kind}; lit ${JSON.stringify(litAgain)}`,
      );
      const relit = await until(litNow, (lit) => sameIds(lit, shownIds));
      check(
        `  ‹ comes back to its cards, none Selected, every route lit again`,
        (await page
          .locator('[data-testid="card"] [data-testid="card-origin"][data-state="selected"]')
          .count()) === 0 && sameIds(relit, shownIds),
        `${relit.length} lit of ${shownIds.length}`,
      );
      // …and the camera is where the commuter had it before the tap: choosing a route
      // never moves it (the owner, 2026-11-23).
      await cardsSettled(page);
      const camBack = await until(view, (v) => sameView(v, camHome));
      check(
        `  and the camera back where it was before the tap`,
        sameView(camBack, camHome),
        JSON.stringify({ camHome, camBack }),
      );
      // A row tapped with no card picked, the owner's own way in: the trip opens with the camera
      // where the row was tapped, the Overview offered to take in its route, and leaving it moves
      // nothing (the owner, 2026-11-23: choosing a route never moves the map).
      const camRow = await view();
      await rows.first().click();
      await shows(TRIP_UP);
      // The card and the camera both at rest.
      await cardsSettled(page);
      const opened2 = (await cardKind()).kind === 'route';
      const moved = !sameView(await view(), camRow);
      const isOverviewOffered = await page.getByRole('button', { name: 'Overview' }).isVisible();
      await leaveTrip();
      await shows(PLACE_UP);
      await cardsSettled(page);
      const camRowBack = await view();
      check(
        `  a row tapped at rest: the trip opens with the camera kept still and the Overview offered, and leaving it moves nothing`,
        opened2 && !moved && isOverviewOffered && sameView(camRowBack, camRow),
        JSON.stringify({ opened: opened2, moved, isOverviewOffered, camRow, camRowBack }),
      );
      // ⇄ turns the routes round and leaves the camera where the commuter tapped
      // the hintuan: no zoom, no glide, even onto another box of the place (the
      // owner, 2026-10-01). Pressed twice, so the card is the way round it was;
      // last, as it may leave another box of the place the one Selected.
      if ((await flip.count()) === 1 && (await flip.isEnabled())) {
        const still = (a, b) =>
          Math.abs(a.zoom - b.zoom) < 0.01 &&
          Math.abs(a.lng - b.lng) < 1e-6 &&
          Math.abs(a.lat - b.lat) < 1e-6;
        // Each card's colour and its first row's route, which it wears
        // (liveries.ts; the map's features know each direction's route).
        const worn = () =>
          page.evaluate(async () => {
            const routeOf = new Map(
              ((await window.__src('saved-routes'))?.features ?? []).map((f) => [
                f.properties.id,
                f.properties.routeId,
              ]),
            );
            return [
              ...document.querySelectorAll('[data-testid="card"] [data-testid="card-origin"]'),
            ].map((c) => ({
              route: routeOf.get(c.querySelector('[data-direction]')?.dataset.direction) ?? null,
              livery: c.dataset.livery,
            }));
          });
        // SWITCH pressed, once the routes have turned round and anything that
        // would move the camera has: what the next reading is of.
        const flipped = async () => {
          const was = await flip.getAttribute('data-back');
          await flip.click();
          await turned(flip, was);
          await cardsSettled(page);
        };
        const before = await view();
        await flipped();
        const turnedView = await view();
        const wornTurned = await worn();
        await flipped();
        const back = await view();
        const wornBack = await worn();
        check(
          `  ⇄ turns the routes round with the camera kept still, there and back`,
          still(before, turnedView) && still(before, back),
          JSON.stringify({ before, turned: turnedView, back }),
        );
        // A route wears one colour both ways round (the owner's ask,
        // 2026-10-12: "stop randomly changing colors"): a card the turn
        // keeps, by its first row's route, keeps its colour; one the turn
        // adds, a route of its own, wears one of its own. A kept colour that
        // clashes on the turn draws again once and keeps that (liveries.ts),
        // so the readings are held from the first turn on, over a second
        // round trip.
        await flipped();
        const wornTurned2 = await worn();
        await flipped();
        const wornBack2 = await worn();
        const keeps = (from, to) =>
          from.every((a) => {
            const b = to.find((x) => x.route === a.route);
            return !b || b.livery === a.livery;
          });
        const readings = [wornTurned, wornBack, wornTurned2, wornBack2];
        check(
          `  and each route keeps its colour turned round, there and back, and round again`,
          wornTurned.length > 0 &&
            readings.flat().every((w) => !!w.route && !!w.livery) &&
            readings.every((r, i) => i === 0 || keeps(readings[i - 1], r)) &&
            keeps(wornTurned, wornTurned2),
          JSON.stringify({ wornTurned, wornBack, wornTurned2, wornBack2 }),
        );
      }
      // ✕ closes it: nothing stays lit.
      await closeCard();
      // Nothing lit as soon as the map has drawn the close: a runner drawing a
      // few frames a second may take more than a quarter second (2026-10-01).
      const closed = await until(litNow, (lit) => lit.length === 0, 2000);
      check(`  ✕ closes it all: nothing lit`, closed.length === 0, `${closed.length} lit`);
    }
  } else {
    // No route stops here: no counter, no SWITCH.
    check(
      `  no route stops here: no counter`,
      (await page.locator('[data-testid="card"] [data-testid="card-count"]').count()) === 0,
    );
  }
  // Closed already where ✕ was tried; the helper would wait out its timeout.
  if ((await cardKind()).kind !== 'none') await closeCard();
  await hides('[data-testid="card"]');
}

// 4. One tap, one kind of thing (the owner's ask, 2026-09-30: "select
// hintuan only show the card, then select route show the route"): a tap on
// a route line inside a hotspot opens the hotspot's card alone — no list,
// the line through it not taken — where until then both were offered, the
// hotspot first. Without hotspot taps the box takes none, so the line under the tap is the
// route's: its trip or the list. SKIP if no such vertex exists.
const inBox = findVertexInsideAnyHotspot(snapshot.routeLines, snapshot.polys);
if (!RUNS_ONE_OFFS) {
  // The last part's, with 4b.
} else if (!inBox) {
  skip(
    'a tap on a route line inside a hotspot opens the hotspot alone',
    'no saved-route vertex lies inside any hotspot polygon today',
  );
} else {
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 18 });
  }, inBox.point);
  await mapIdle(page);
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await shows();
  const state = await cardKind();
  const lists = await page.locator('[data-testid="chooser"]').count();
  const seen = `card ${state.kind} "${state.text.split('\n')[0] ?? ''}"; ${lists} list(s)`;
  if (isHotspotTapOn)
    // Its card lights the routes it lists, as any hotspot's card does.
    check(
      'a tap on a route line inside a hotspot opens the hotspot alone: its card, no list',
      state.kind === 'hotspot' && state.text.includes(inBox.hotspot.name) && lists === 0,
      seen,
    );
  else
    check(
      "hotspot taps off: a tap on a route line inside a hotspot is the route's, its trip or the list, no place's card",
      state.kind !== 'hotspot' && (state.kind === 'route' || lists > 0),
      seen,
    );
  await closeCard();
}

// 4a. A tap where two routes share a road, clear of every box: the route
// list, the routes as RouteCards and nothing else (the owner, 2026-09-29:
// the Chooser that asked here before is the list now), and a route's row
// opens its card. SKIP if no such vertex exists.
const loopRouteIds = new Set(
  await page.evaluate(() =>
    import('/src/features/routes/published/fetch-index.ts')
      .then((f) => f.fetchIndex())
      .then((index) => index.directions.filter((v) => v.route?.isLoop).map((v) => v.routeId))
      .catch(() => []),
  ),
);
const hit = findSharedVertexOutsideHotspots(snapshot.routes, snapshot.polys, loopRouteIds);
if (!RUNS_ONE_OFFS) {
  // The last part's, with 4b.
} else if (!hit) {
  skip(
    'a tap where two routes share a road lists them, and nothing else',
    'no route vertex outside the boxes has another route within 3 m today',
  );
} else {
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 18 });
  }, hit);
  await mapIdle(page);
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await shows();
  const chooser = page.locator('[data-testid="chooser"]');
  const has = (await chooser.count()) > 0;
  const text = has ? await chooser.first().innerText() : '';
  const cards = chooser.locator('[data-testid="chooser-origin"]');
  const cardCount = has ? await cards.count() : 0;
  // A hotspot's row is a list row outside every RouteCard.
  const hotspotRows = has
    ? await chooser
        .locator(
          'xpath=.//button[@data-testid="chooser-item"][not(ancestor::*[@data-testid="chooser-origin"])]',
        )
        .count()
    : 0;
  check(
    'a tap where two routes share a road lists them, and nothing else',
    has && cardCount > 0 && hotspotRows === 0,
    has
      ? `${text.split('\n')[0]}; ${cardCount} card(s), ${hotspotRows} hotspot row(s)`
      : `no list; card ${(await cardKind()).kind}`,
  );
  if (has) {
    const items = chooser.locator('button[data-testid="chooser-item"]');
    // The count stays the routes', a card each: the list's name for a screen reader, since the
    // list draws no header.
    const title = `${cardCount} ${cardCount === 1 ? 'Route' : 'Routes'}`;
    const named = await chooser.getAttribute('aria-label');
    check(
      `  named "${title}": the routes' count, not the hotspot's`,
      named === title,
      String(named),
    );
    // A list lights every route it shows; a tap on a card off its rows
    // narrows the lights to its routes, in its colour over the rest, and a
    // second lets it go; a row opens its trip straight away, and ‹ comes
    // back to every card at rest (the owner, 2026-09-29).
    const listedNow = async () => (await cardDirections(chooser.first())).filter(Boolean);
    const listed = await listedNow();
    const asking = await litNow();
    check(
      '  the list lights every route it shows',
      listed.length > 0 && sameIds(asking, listed),
      `${asking.length} lit, ${listed.length} listed`,
    );
    const row = items.last();
    const card = row.locator('xpath=ancestor::*[@data-livery][1]');
    const colour = await card.getAttribute('data-livery');
    const name = card.locator('[data-testid="chooser-select"]');
    // A tap on a card off its rows opens its first row's trip, its line alone lit; no card is
    // Selected on the public map (the owner, 2026-11-22). The back button goes back.
    const firstId = await card
      .locator('[data-testid="chooser-item"]')
      .first()
      .getAttribute('data-direction');
    await name.click();
    await shows(TRIP_UP);
    const openedLit = await until(litNow, (lit) => lit.length === 1);
    const openedKind = (await cardKind()).kind;
    const selectedOnOpen = await chooser.locator('[data-state="selected"]').count();
    check(
      "  a tap on a card off its rows opens its first row's trip, its line alone lit, nothing Selected",
      openedKind === 'route' && sameIds(openedLit, [firstId]) && selectedOnOpen === 0,
      `card ${openedKind}; lit ${JSON.stringify(openedLit)}; first row ${firstId}; ${selectedOnOpen} Selected`,
    );
    await leaveTrip();
    await hides('[data-testid="card"]');
    await page
      .waitForFunction(
        () => !document.querySelector('[data-testid="chooser"]')?.closest('[hidden]'),
        null,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the back button on the trip: the route list not back within 3000 ms');
      });
    // Its row: the trip opens, and the back button brings the list back at rest.
    await row.click();
    await shows(TRIP_UP);
    const state = await cardKind();
    check(
      "  the route's row opens the route card straight away",
      state.kind === 'route',
      state.kind,
    );
    if (state.kind === 'route') {
      const tripColour = await page
        .locator('[data-testid="trip"]')
        .first()
        .getAttribute('data-livery');
      check(
        '  in the colour of the card it was picked from',
        !!colour && tripColour === colour,
        `card ${colour}, trip ${tripColour}`,
      );
      const seenTrip = await rideLook(page);
      const endsTrip = await endsWear(tripColour);
      check(
        "  its line in the trip card's colour too, its end circles ringed in it",
        wears(seenTrip, LOOKS?.byLivery[tripColour]) && endsTrip.ok,
        `${tripColour}: ${JSON.stringify(seenTrip)}; ${endsTrip.detail}`,
      );
      // The list stays behind the trip, hidden, for the trip to go back to: the back button.
      await leaveTrip();
      await hides('[data-testid="card"]');
      await page
        .waitForFunction(
          () => !document.querySelector('[data-testid="chooser"]')?.closest('[hidden]'),
          null,
          { timeout: 3000 },
        )
        .catch(() => {
          throw new Error('the back button on the trip: the route list not back within 3000 ms');
        });
      const again = (await chooser.first().isVisible()) ? await chooser.first().innerText() : '';
      check(
        '  the back button on the trip goes back to the list, as it was',
        again === text && (await cardKind()).kind === 'none',
        again ? `card ${(await cardKind()).kind}` : 'the list did not come back',
      );
      const relit = await until(litNow, (lit) => sameIds(lit, listed));
      const stillSelected = await chooser.locator('[data-state="selected"]').count();
      check(
        '  it comes back at rest: nothing Selected, every route lit',
        stillSelected === 0 && sameIds(relit, listed),
        `${stillSelected} Selected; ${relit.length} lit, ${listed.length} listed`,
      );
      // A list of one card wears that card's colour; of several, the
      // selected blue (the owner's asks, 2026-09-29 and 2026-10-02).
      const listCards = chooser.first().locator('[data-testid="chooser-origin"]');
      const oneCard =
        (await listCards.count()) === 1
          ? await listCards.first().getAttribute('data-livery')
          : null;
      const seenRest = await rideLook(page);
      // Lit with no trip open: its lines alone, no ends to wear the colour (the owner, 2026-11-22).
      check(
        oneCard ? "  in its one card's colour again" : '  in the selected blue again',
        wears(seenRest, oneCard ? LOOKS?.byLivery[oneCard] : LOOKS?.lit),
        `${oneCard ?? 'blue'}: ${JSON.stringify(seenRest)}`,
      );
      // SWITCH lights all of the other way round, nothing Selected. Vice Versa, floating on the
      // map over the list (the owner, 2026-11-21).
      const flip = page.locator('[data-testid="chooser-flip"]');
      if (!(await flip.isEnabled())) {
        skip(
          '  SWITCH lights the other way round, nothing Selected',
          'nothing drawn the other way round under this tap',
        );
      } else {
        const was = await flip.getAttribute('data-back');
        await flip.click();
        await turned(flip, was);
        const otherWay = await listedNow();
        const switched = await until(litNow, (lit) => sameIds(lit, otherWay));
        const stillPicked = await chooser.locator('[data-state="selected"]').count();
        check(
          '  SWITCH lights the other way round, nothing Selected',
          stillPicked === 0 && otherWay.length > 0 && sameIds(switched, otherWay),
          `${switched.length} lit, ${otherWay.length} listed, ${stillPicked} Selected`,
        );
      }
      // The filter: the map lights what the cards list under each kind of ride, and All lighting
      // the whole list again (README decision 14). The
      // camera's framing is 4a′'s, where a tap lists more than one kind of ride.
      const filterButton = page.locator('[data-testid="chooser-filter"]');
      // The menu's switches apply as they are tapped: Clear all, then the one kind on, then ✕.
      const menu = page.getByTestId('mode-filter');
      const filterTo = async (label) => {
        await filterButton.click();
        await menu.getByRole('button', { name: 'Clear all' }).click();
        if (label !== 'All') await menu.getByRole('switch', { name: label, exact: true }).click();
        await menu.getByRole('button', { name: 'Close' }).click();
        await until(
          () => filterButton.getAttribute('aria-label'),
          (l) => l === (label === 'All' ? 'Filter' : `Filter: ${label}`),
        );
      };
      const before = await listedNow();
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
        const listedUnder = await listedNow();
        const litUnder = await until(litNow, (lit) => sameIds(lit, listedUnder));
        agree.push({
          label,
          listed: listedUnder.length,
          lit: litUnder.length,
          ok: sameIds(litUnder, listedUnder),
        });
      }
      const selectedLeft = await chooser.locator('[data-state="selected"]').count();
      check(
        '  each filter lights just what the cards list, nothing Selected',
        selectedLeft === 0 &&
          agree.every((a) => a.ok) &&
          agree.some((a) => a.listed < before.length),
        `${selectedLeft} Selected after; ` +
          agree.map((a) => `${a.label} ${a.lit}/${a.listed}`).join(', ') +
          ` of ${before.length}`,
      );
      await filterTo('All');
      const allAgain = await until(litNow, (lit) => sameIds(lit, before));
      check(
        '  All lights the whole list again',
        sameIds(allAgain, before),
        `${allAgain.length} lit, ${before.length} listed`,
      );
      // Several kinds at once: the button names them, and the map lights what both leave listed.
      // Escape closes the menu alone, the list kept behind it, and the focus is the button's again.
      await filterButton.click();
      await menu.getByRole('switch', { name: 'Jeepney', exact: true }).click();
      await menu.getByRole('switch', { name: 'Bus', exact: true }).click();
      await page.keyboard.press('Escape');
      // The name read already, the picks applied as tapped: wait for the menu's own close, which
      // unmounts it on the dialog's `close` event, after the key.
      await until(
        () => menu.count(),
        (n) => n === 0,
      );
      const named = await until(
        () => filterButton.getAttribute('aria-label'),
        (l) => l === 'Filter: Jeepney, Bus',
      );
      const listedBoth = await listedNow();
      const litBoth = await until(litNow, (lit) => sameIds(lit, listedBoth));
      const isFocusBack = await filterButton.evaluate((el) => el === document.activeElement);
      check(
        '  two kinds at once: named on the button, lit as listed; Escape closes the menu alone, focus back',
        named === 'Filter: Jeepney, Bus' &&
          sameIds(litBoth, listedBoth) &&
          (await menu.count()) === 0 &&
          (await chooser.count()) > 0 &&
          isFocusBack,
        `"${named}"; ${litBoth.length} lit, ${listedBoth.length} listed; menu ${await menu.count()}, list ${await chooser.count()}, focus back ${isFocusBack}`,
      );
      // On the public map a new list keeps the kinds picked: Jeepney and Bus, the two this tap lists
      // (both still drawn, so the tap still lists them), then the same tap again.
      await filterButton.click();
      await menu.getByRole('button', { name: 'Clear all' }).click();
      await menu.getByRole('switch', { name: 'Jeepney', exact: true }).click();
      await menu.getByRole('switch', { name: 'Bus', exact: true }).click();
      await menu.getByRole('button', { name: 'Close' }).click();
      await closeCard();
      await page.evaluate((c) => {
        window.__map.jumpTo({ center: c, zoom: 18 });
      }, hit);
      await mapIdle(page);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await shows();
      const keptLabel = await filterButton.getAttribute('aria-label');
      check(
        '  a new list keeps the kinds picked',
        keptLabel === 'Filter: Jeepney, Bus',
        String(keptLabel),
      );
      await filterTo('All');
      // Left on one kind of ride, the map keeps it: with nothing open its
      // own filter stands over locate-me and says so, the map draws fewer routes, and a new list
      // would start on it; All again from there draws them all.
      const restingCount = () =>
        page.evaluate(() => window.__map.getFilter('saved-routes-line')?.[2]?.[2]?.[1]?.length);
      const allDrawn = await restingCount();
      await filterTo('Ferry');
      await closeCard();
      const mapFilter = page.locator('[data-testid="map-filter"]');
      await mapFilter.waitFor({ timeout: 5000 }).catch(() => {});
      const mapLabel = await mapFilter.getAttribute('aria-label').catch(() => null);
      const ferryDrawn = await restingCount();
      check(
        '  the map keeps the kind picked: its own filter says so, and draws that kind alone',
        mapLabel === 'Filter: Ferry' && ferryDrawn < allDrawn,
        `"${mapLabel}"; ${ferryDrawn} drawn of ${allDrawn}`,
      );
      // All again from the map's own filter, or the suite goes on with Ferry picked.
      if ((await mapFilter.count()) > 0) {
        await mapFilter.click();
        await menu.getByRole('button', { name: 'Clear all' }).click();
        await menu.getByRole('button', { name: 'Close' }).click();
      }
      const againDrawn = await until(restingCount, (n) => n === allDrawn);
      check(
        '  All again on the map: every route drawn',
        (await mapFilter.getAttribute('aria-label')) === 'Filter' && againDrawn === allDrawn,
        `${againDrawn} drawn of ${allDrawn}`,
      );
    }
    await closeCard();
  }
}

// 4a′. The filter lights what it leaves listed and moves nothing (the owner, 2026-11-23: choosing a
// route never moves the map): where a rail line runs over a jeep's road, outside every box, one
// tap lists both kinds of ride, and narrowing the list to the rail keeps the camera still, the
// Overview offered to take the rail in. The last part's, with 4a.
if (RUNS_ONE_OFFS) {
  const modeOf = new Map(
    JSON.parse(readFileSync('public/data/index.v6.json', 'utf8')).variants.map((v) => [
      v.route_id,
      v.route.mode,
    ]),
  );
  const rails = snapshot.routes.filter((r) => modeOf.get(r.routeId) === 'lrt');
  const jeeps = snapshot.routes.filter((r) => modeOf.get(r.routeId) === 'jeepney');
  const mixed = rails
    .flatMap((r) => r.coords)
    .find(
      (c) =>
        !snapshot.polys.some((p) => pointInPolygon(c, p.ring)) &&
        jeeps.some((j) => metresToLine(c, j.coords) < 3),
    );
  if (!mixed) {
    check(
      'a tap where a rail line runs over a jeep road: the Train filter lights the rail, the camera kept still',
      false,
      'the map file has no such road any more: pick another two kinds of ride',
    );
  } else {
    await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 18 });
    }, mixed);
    await mapIdle(page);
    const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await shows();
    const chooser = page.locator('[data-testid="chooser"]');
    const liveries = await chooser
      .locator('[data-testid="chooser-origin"]')
      .evaluateAll((els) => els.map((e) => e.dataset.livery));
    const filterButton = page.locator('[data-testid="chooser-filter"]');
    const camera = () =>
      page.evaluate(() => {
        const { lng, lat } = window.__map.getCenter();
        return { lng, lat, zoom: window.__map.getZoom() };
      });
    const cameraWas = await camera();
    await filterButton.click();
    const menu = page.getByTestId('mode-filter');
    await menu.getByRole('switch', { name: 'Train', exact: true }).click();
    await menu.getByRole('button', { name: 'Close' }).click();
    await until(
      () => filterButton.getAttribute('aria-label'),
      (l) => l === 'Filter: Train',
    );
    const listed = (await cardDirections(chooser.first())).filter(Boolean);
    const lit = await until(litNow, (ids) => sameIds(ids, listed));
    await mapIdle(page);
    const cameraNow = await camera();
    const moved =
      Math.abs(cameraNow.zoom - cameraWas.zoom) > 1e-6 ||
      Math.abs(cameraNow.lng - cameraWas.lng) > 1e-9 ||
      Math.abs(cameraNow.lat - cameraWas.lat) > 1e-9;
    const isOverviewOffered = await page.getByRole('button', { name: 'Overview' }).isVisible();
    check(
      'a tap where a rail line runs over a jeep road: the Train filter lights the rail, the camera kept still',
      liveries.some((l) => l?.includes('rail')) &&
        liveries.includes('jeep') &&
        listed.length > 0 &&
        sameIds(lit, listed) &&
        !moved &&
        isOverviewOffered,
      `cards ${liveries.join(', ')}; ${lit.length} lit, ${listed.length} listed; camera ${JSON.stringify(cameraWas)} → ${JSON.stringify(cameraNow)}; Overview ${isOverviewOffered ? 'offered' : 'hidden'}`,
    );
    // The map keeps the picks: All again, so what follows taps every kind of ride.
    await filterButton.click();
    await menu.getByRole('button', { name: 'Clear all' }).click();
    await menu.getByRole('button', { name: 'Close' }).click();
    await closeCard();
  }
}

/**
 * The GeoJSON sources drawn from Para's cell files after each move, from ESTABLISHMENT_FILL_ZOOM
 * (establishment-cell-layer.ts) in.
 */
const CELL_PLACE_SOURCES = ['establishments-extra', 'establishments-overture'];

// The GL programs a tap at `at`, at zoom 17, adds as the first tap of a page
// of its own, once its trip is framed and the map settled, read as 4b's own
// tap was until 2026-10-05: `{ opened, added, standIn, placesUnset }`,
// `opened` whether a trip came up (programsAtRest's keys, programsSince),
// `placesUnset` the cell-file sources whose places never came before the
// baseline. A page of its own, not this one loaded again: section 5 counts
// this page's map file once. Its errors and requests are watched as this
// page's are.
const firstTapPrograms = async (at) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await nodeFetch(p);
    await p.addInitScript(() => {
      window.__src = async (id) => {
        const s = window.__map?.getSource(id);
        return s ? await s.getData() : null;
      };
    });
    recordFailedLoads(p, failedLoads);
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    p.on('request', (req) => {
      if (/router\.project-osrm\.org/.test(req.url())) osrmHit = true;
      if (/\.supabase\.co/.test(req.url())) supabaseHit = true;
    });
    await p.goto(`${BASE}/`, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
    await waitForSource(p, 'saved-routes');
    // The warm-up drawn first (it runs after the map's first idle), so the
    // baseline below holds its programs and the tap's are only the tap's.
    await programsAtRest(p);
    // The view's places from Para's own cell files (the pawnshops and
    // Overture's, establishment-cell-layer.ts) are fetched after the jump's
    // moveend and only then set on their GeoJSON sources, which read as
    // loaded, and empty, until they are: their symbol programs would be
    // counted as the tap's on a runner slow to fetch them. So the jump waits
    // for each source's setData to be taken in (MapLibre's 'sourcedata' of
    // type 'content', which comes for a view with no places too).
    const placesUnset = await p.evaluate(
      ([c, ids]) =>
        new Promise((done) => {
          const m = window.__map;
          // A source not added yet is waited for too: added later, it is drawn at once.
          const waiting = new Set(ids);
          const finish = () => {
            clearTimeout(timer);
            m.off('sourcedata', onData);
            done([...waiting]);
          };
          const onData = (e) => {
            if (e.sourceDataType !== 'content') return;
            waiting.delete(e.sourceId);
            if (waiting.size === 0) finish();
          };
          const timer = setTimeout(finish, 20000);
          m.on('sourcedata', onData);
          m.jumpTo({ center: c, zoom: 17 });
        }),
      [at, CELL_PLACE_SOURCES],
    );
    await mapIdle(p);
    // Its keys as the baseline: the warm-up has come and gone with the jump above.
    const rest = await programsAtRest(p, 0);
    const box = await p.locator('canvas.maplibregl-canvas').boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const opened = await p
      .locator('[data-testid="card"] [data-testid="trip"]')
      .first()
      .waitFor({ state: 'visible', timeout: 10000 })
      .then(
        () => true,
        () => false,
      );
    // The trip framed on its whole route, as 4b waits for it, then the map settled.
    await cardsSettled(p);
    return { opened, placesUnset, ...(await programsSince(p, rest.keys)) };
  } finally {
    await p.close();
  }
};

// 4b. Rest and lit: every direction rests in one light blue, opaque; one
// route alone under the tap opens its card directly, drawn in its trip card's colour over
// the rest; closing the card lights nothing again. Nothing fades and nothing
// is see-through (the owner's two looks, 2026-09-29).
if (RUNS_ONE_OFFS) {
  const looks = await paintNow(page);
  check(
    'the lines rest opaque in Map/RouteLine/surface-default, lit in …/surface-selected, none shaded',
    twoLooks(looks),
    JSON.stringify(looks),
  );
  // A train line rests in its own line's pale, not the blue (the owner's ask, 2026-10-13).
  if (!MAP)
    skip(
      "a train line rests in its own line's pale",
      'map-colours.ts cannot be read from this server',
    );
  else
    check(
      "a train line rests in its own line's pale: Map/Rail/<line>/surface-pale",
      looks?.rails['lrt-1'] === MAP['Map/Rail/LightRailWayOne/surface-pale'] &&
        looks?.rails['lrt-2'] === MAP['Map/Rail/LightRailWayTwo/surface-pale'] &&
        looks?.rails['mrt-3'] === MAP['Map/Rail/MetroRailWayThree/surface-pale'],
      JSON.stringify(looks?.rails),
    );
  // The owner's route-line rule: at rest one pale for every road route and no rim; lit, the line
  // on the neutral-800 casing.
  if (MAP)
    check(
      'at rest every road route in one pale, with no rim; lit, on Map/RouteLine/casing',
      looks?.roadLayers.length === 0 &&
        looks?.casingShown === false &&
        looks?.litCasing === MAP['Map/RouteLine/casing'],
      JSON.stringify({
        roads: looks?.roadLayers,
        casing: looks?.casingShown,
        lit: looks?.litCasing,
      }),
    );
  const clean = findVertexOutsideHotspots(snapshot.routes, snapshot.polys);
  if (!clean) {
    skip(
      'a tap on one route opens its card straight away',
      'every route vertex lies inside a hotspot or on a road another route shares today',
    );
  } else {
    await page.evaluate((c) => {
      window.__map.jumpTo({ center: c, zoom: 17 });
    }, clean);
    await mapIdle(page);
    const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
    const readCamera = () =>
      page.evaluate(() => {
        const m = window.__map;
        const c = m.getCenter();
        return { lng: c.lng, lat: c.lat, zoom: m.getZoom() };
      });
    const camBeforeTap = await readCamera();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await shows();
    const state = await cardKind();
    const chooserCount = await page.locator('[data-testid="chooser"]').count();
    check(
      'a tap on one route opens its card straight away',
      state.kind === 'route' && chooserCount === 0,
      `card ${state.kind}, list count ${chooserCount}`,
    );
    if (state.kind === 'route') {
      // Named for its direction, the trip runs from where that leaves (the
      // top row, its pesos in a tile under the card since 3778:3183) to where
      // it goes (the bottom row).
      const label =
        (await page.locator('[data-testid="card"]').first().getAttribute('aria-label')) ?? '';
      const [from = '', to = ''] = label.split(' → ');
      const row = (id) =>
        page
          .locator(`[data-testid="${id}"] [data-part="name"]`)
          .first()
          .innerText()
          .then(
            (t) => t.replace(/\s+/g, ' ').trim(),
            () => '',
          );
      const [top, bottom] = [await row('trip-origin'), await row('trip-destination')];
      check(
        '  the card runs from where its direction leaves to where it goes',
        !!from && !!to && top === from && bottom === to,
        `"${label}": top "${top}", bottom "${bottom}"`,
      );
      const litIds = (await page.evaluate(() => window.__lit('saved-routes'))) ?? [];
      check('  exactly one direction is lit', litIds.length === 1, JSON.stringify(litIds));
      // On a desktop too, the trip opens with the camera where the commuter had it (the owner,
      // 2026-11-23: choosing a route never moves the map), read once the card is at rest; the
      // Overview, pressed, takes in its whole route beside the docked panel.
      await cardsSettled(page);
      const camAfterTap = await readCamera();
      const overview = page.getByRole('button', { name: 'Overview' });
      const isOverviewOffered = await overview.isVisible();
      check(
        '  the camera stays where it was, and the Overview is offered',
        Math.abs(camAfterTap.zoom - camBeforeTap.zoom) < 0.01 && isOverviewOffered,
        `zoom ${camBeforeTap.zoom.toFixed(2)} → ${camAfterTap.zoom.toFixed(2)}; Overview ${isOverviewOffered ? 'offered' : 'hidden'}`,
      );
      if (isOverviewOffered) await overview.click();
      await cardsSettled(page);
      const litLine = await page.evaluate(
        async (ids) =>
          (await window.__src('saved-routes'))?.features.find((f) => ids.includes(f.properties.id))
            ?.geometry.coordinates ?? [],
        litIds,
      );
      const openFit = await routeFitted(page, litLine);
      check('  the Overview takes in the whole route, beside the panel', openFit.ok, openFit.why);
      // The chevrons: flowing along the lit direction, each cut to exactly
      // the lit line's width. Measured on screen, across the chevron's own
      // axis (outer tip to inner tip); the line's width comes from
      // line-style.ts itself where the dev server can serve it.
      await waitForSource(page, 'direction-arrows', 3000);
      const chevrons = await page.evaluate(async () => {
        const m = window.__map;
        let line = null;
        try {
          const { litWidthAt } = await import('/src/features/routes/map/line-style.ts');
          line = litWidthAt(m.getZoom());
        } catch {
          // A server that cannot serve line-style.ts: each chevron is held to its own width alone.
        }
        const all = ((await window.__src('direction-arrows'))?.features ?? []).map((f) => {
          const p = f.geometry.coordinates[0].map((c) => m.project(c));
          const ax = p[3].x - p[0].x;
          const ay = p[3].y - p[0].y;
          const len = Math.hypot(ax, ay);
          const across =
            2 *
            Math.max(...p.map((q) => Math.abs(((q.x - p[0].x) * ay - (q.y - p[0].y) * ax) / len)));
          return { across, meant: f.properties.across };
        });
        return { line, all };
      });
      const fit = chevrons.all.every(
        (c) =>
          Math.abs(c.across - c.meant) < 0.5 &&
          (chevrons.line == null || Math.abs(c.meant - chevrons.line) < 0.01),
      );
      check(
        '  chevrons ride the lit line, each as wide as it',
        chevrons.all.length > 0 && fit,
        `${chevrons.all.length} chevrons, ${chevrons.all[0]?.across.toFixed(2)} px across; the lit line ${chevrons.line?.toFixed(2) ?? 'unread'} px`,
      );
      // Lit, they flow for a while (ARROWS_FLOW_MS, about 3 s of flowing) and then rest where they
      // are until the map is touched (the owner, 2026-11-23); flowing, fifteen steps a second rather
      // than every frame, so a phone's main thread is not kept busy: a look a second apart finds
      // them moved, in about fifteen redraws.
      const where = () =>
        page.evaluate(async () =>
          ((await window.__src('direction-arrows'))?.features ?? [])
            .map((f) => f.geometry.coordinates[0][0].map((v) => v.toFixed(7)).join())
            .join('|'),
        );
      // The tap compiled no GL program: the lit layers' were compiled while
      // the map was idle (the end circles' too, until they became DOM markers
      // on 2026-10-12), and the orange stretches draw with the lit line's
      // (the cheap-phone plan, steps 2 and 3, 2026-10-04). Asked of this tap
      // made again as the first of a page of its own (firstTapPrograms): on
      // this page the taps of 3, 4 and 4a lit routes at zoom 18 and opened a
      // trip on its whole route, its ends in view, so both programs were
      // compiled long before this tap, steps 2 and 3 or not (review of steps
      // 2 and 3, 2026-10-05).
      const compiled = await firstTapPrograms(clean);
      check(
        '  and it compiled no GL program',
        compiled.opened && compiled.placesUnset.length === 0 && compiled.added.length === 0,
        `the same tap, the first of a page of its own: ${compiled.opened ? 'its trip' : 'no trip'} opened; ` +
          (compiled.placesUnset.length
            ? `no places set on ${compiled.placesUnset.join(', ')} in 20 s before the baseline; `
            : '') +
          `${compiled.added.length} added${compiled.added.length ? ': ' + compiled.added.join(', ') : ''}` +
          (compiled.standIn.length
            ? `; and ${compiled.standIn.length} a real basemap compiles at load, which the stand-in does not: ${compiled.standIn.map((k) => k.split('/')[0]).join(', ')}`
            : ''),
      );
      // The flow is counted where the tap was, close in: a runner drawing
      // without a GPU manages a few frames a second on a whole route, and the
      // flow steps on frames.
      await page.evaluate((c) => {
        window.__map.jumpTo({ center: c, zoom: 17 });
      }, clean);
      await mapIdle(page);
      /** How many times the chevrons are drawn in the next `ms`. */
      const drawsIn = (ms) =>
        page.evaluate(
          (ms) =>
            new Promise((resolve) => {
              const src = window.__map.getSource('direction-arrows');
              const set = src.setData;
              let n = 0;
              src.setData = function (...a) {
                n++;
                return set.apply(this, a);
              };
              setTimeout(() => {
                src.setData = set;
                resolve(n);
              }, ms);
            }),
          ms,
        );
      // Lit long enough, they rest: no redraw in a whole 600 ms, within their while and a margin.
      const atRest = await until(
        () => drawsIn(600),
        (n) => n === 0,
        10000,
      );
      const restingAt = await where();
      check(
        '  having flowed their while, they rest where they are, still drawn',
        atRest === 0 && restingAt !== '',
        `${atRest} redraw(s) in 600 ms; ${restingAt === '' ? 'none drawn' : 'drawn'}`,
      );
      // A mouse dragging the map a little (a touch, not a tap, which would close the trip): they
      // flow again, fifteen steps a second.
      const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
      const [mx, my] = [canvas.x + canvas.width * 0.75, canvas.y + canvas.height * 0.5];
      await page.mouse.move(mx, my);
      await page.mouse.down();
      await page.mouse.move(mx + 20, my + 20, { steps: 4 });
      await page.mouse.up();
      await mapIdle(page);
      const flowA = await until(where, (w) => w !== '');
      const sets = await drawsIn(1000);
      const flowB = await where();
      check(
        '  touched, they flow again, about fifteen steps a second',
        flowA !== '' && flowA !== flowB && sets >= 8 && sets <= 18,
        `${flowA === flowB ? 'still' : 'moved'}; ${sets} redraw(s) in a second`,
      );
      // The orange stretches: where this direction passes a hintuan, on the same "passes" rule as the card's count.
      const litId = litIds[0] ?? '';
      const stretches = await page.evaluate(
        async (id) =>
          ((await window.__src('saved-routes-pass'))?.features ?? []).filter(
            (f) => f.properties.id === id,
          ).length,
        litId,
      );
      const passLit = (await page.evaluate(() => window.__lit('saved-routes-pass'))) ?? [];
      check(
        '  the orange stretches of the lit direction are lit with it',
        stretches > 0 && passLit.includes(litId),
        `${stretches} stretch(es); lit on the stretches: ${JSON.stringify(passLit)}`,
      );
      // Orange on the lit line only (the owner's two looks, 2026-09-29): no
      // other direction's stretches lit, and no layer left painting them all.
      const alwaysOn = await page.evaluate(() => !!window.__map.getLayer('saved-routes-pass'));
      check(
        '  and on no other line',
        passLit.length === 1 && !alwaysOn,
        `lit on the stretches: ${JSON.stringify(passLit)}; the old layer for every line ${alwaysOn ? 'still there' : 'gone'}`,
      );
      // A hintuan's row picks it (the owner's Timeline State=Selected,
      // 2026-09-29), here with the card in the top-left corner: the pill's
      // pesos are the app's own sums over rideCut's metres, the route stays
      // whole with a circle popping up at the hintuan (the owner's ask of
      // 2026-09-30: "now I don't want to cut the route") and the rest of its
      // line past there in the card's surface-pale (his ask of 2026-10-12),
      // and the camera glides the hintuan to the right of the card; a second
      // tap lets it go, circle, pale rest and all, and ✕ lets a pick go.
      const cardEl = page.locator('[data-testid="card"]').first();
      const rows = cardEl.locator('[data-testid="trip-hintuan"]');
      // A build without ride picking (VITE_RIDE_PICKS) lists the stops as plain rows, with no
      // button to pick one.
      const isPickingOff =
        (await rows.count()) > 0 &&
        (await cardEl.locator('[data-testid="trip-hintuan-pick"]').count()) === 0;
      if ((await rows.count()) === 0) {
        skip(
          '  a hintuan row picks it, priced from the start, a circle at it on the map',
          'no hintuan on this direction yet',
        );
      } else if (isPickingOff) {
        console.log(
          'SKIP  a hintuan row picks it, the ends picked in its place: picking is off in this build (VITE_RIDE_PICKS)',
        );
      } else {
        const pickedIndex = Math.floor(((await rows.count()) - 1) / 2);
        const row = rows.nth(pickedIndex);
        const rowId = await row.getAttribute('data-hintuan');
        const want = await page.evaluate(
          async ([id, rowId]) => {
            try {
              const [{ rideFare }, { rideCut, rideSpan, travelLine }, { kmLabel }] =
                await Promise.all([
                  import('/src/features/routes/model/fares.ts'),
                  import('/src/features/routes/model/ride.ts'),
                  import('/src/shared/utils/geo.ts'),
                ]);
              const { fetchIndex } = await import('/src/features/routes/published/fetch-index.ts');
              const { fetchLine } = await import('/src/features/routes/published/fetch-line.ts');
              const m = await fetchIndex();
              const found = m.directions.find((x) => x.id === id);
              const v = found && { ...found, shape: (await fetchLine(id)) ?? found.shape };
              const cut = v && rideCut(v, m.hotspots, rowId);
              const line = v ? travelLine(v, m.hotspots) : [];
              // Priced from the Start's box, where a ride with no start leaves.
              const metres = v && rideSpan(v, m.hotspots, null, rowId)?.metres;
              return cut && metres !== undefined
                ? {
                    fare: rideFare(v.route?.mode, metres) ?? null,
                    km: kmLabel(metres),
                    at: cut.at,
                    end: line[line.length - 1],
                  }
                : null;
            } catch {
              return null;
            }
          },
          [litId, rowId],
        );
        const kmBefore = await cardEl.locator('[data-testid="trip-km"]').innerText();
        const pick = row.locator('button[data-testid="trip-hintuan-pick"]');
        await pick.scrollIntoViewIfNeeded();
        await pick.click();
        await inState(row, 'selected');
        await cardsSettled(page);
        // On a train the station's code comes first, "GL04 ₱20" (the
        // owner, 2026-10-13): the pesos are their own half then.
        const fare = row.locator('[data-testid="trip-hintuan-fare"]');
        const pesos = fare.locator('[data-part="pesos"]');
        const pill = (await fare.count())
          ? ((await pesos.count()) ? await pesos.innerText() : await fare.innerText()).trim()
          : null;
        const seen = await page.evaluate(async (at) => {
          const m = window.__map;
          const c = m.getCanvas().getBoundingClientRect();
          const d = document.querySelector('[data-testid="card"]').getBoundingClientRect();
          const q = at && m.project(at);
          const pins = document.querySelectorAll('[data-testid="hintuan-pin"]');
          const p = pins[0]?.getBoundingClientRect();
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
            lit: (await window.__lit('saved-routes')) ?? [],
            // The pale stretches, one line each: the source holds them as one
            // MultiLineString (useRideRest).
            rest: ((await window.__src('ride-rest'))?.features ?? []).flatMap(
              (f) => f.geometry.coordinates,
            ),
            restColour: m.getLayer('ride-rest-line')
              ? m.getPaintProperty('ride-rest-line', 'line-color')
              : null,
            // The dots along the line (StationLabels): along the rest past the pick, or before it, and their rings.
            stations: [...document.querySelectorAll('[data-testid="station-label"]')].map((e) => ({
              paled: e.hasAttribute('data-paled'),
              ring: getComputedStyle(e.querySelector('.station-label-tap > span:first-child'))
                .backgroundColor,
              // The name's opacity, 0.6 outside the ride (Label's Unselected); null, the dot alone.
              fade: e.querySelector('[data-part="label"]')
                ? getComputedStyle(e.querySelector('[data-part="label"]')).opacity
                : null,
            })),
            line: lineColour,
            pale: cardPale,
            order: m.getLayersOrder(),
            livery: trip?.dataset.livery ?? null,
            pins: pins.length,
            off:
              p && q
                ? Math.hypot(
                    p.left + p.width / 2 - (c.left + q.x),
                    p.top + p.height / 2 - (c.top + q.y),
                  )
                : null,
            dots: document.querySelectorAll('[data-testid="ride-dot"]').length,
            x: q ? c.left + q.x : null,
            y: q ? c.top + q.y : null,
            cardRight: d.right,
            top: c.top,
            bottom: c.bottom,
            right: c.right,
            padding: Object.values(m.getPadding()).every((v) => v === 0),
          };
        }, want?.at ?? null);
        // The pill and the fare tile both hold the pesos to there (the
        // owner, 2026-09-30: the pill's "Calculated Fare" gave way to its value).
        const fareTile = (await cardEl.locator('[data-testid="trip-fare"]').count())
          ? (await cardEl.locator('[data-testid="trip-fare"]').innerText()).trim()
          : null;
        check(
          '  a hintuan row picks it: Selected, its pill and the fare tile the pesos from the start to there',
          (await row.getAttribute('data-state')) === 'selected' &&
            (!want || want.fare == null || (pill === want.fare && fareTile === want.fare)),
          `pill "${pill}"; tile "${fareTile}"${want ? `, the sums "${want.fare}"` : ''}`,
        );
        // The Distance tile follows the pick too (the owner, 2026-09-30).
        const kmPicked = (await cardEl.locator('[data-testid="trip-km"]').innerText()).trim();
        check(
          '  the Distance tile the ride from the start to there',
          want ? kmPicked === want.km : kmPicked !== '',
          `"${kmPicked}"${want ? `, the sums "${want.km}"` : ''}; the whole ride ${kmBefore}`,
        );
        check(
          '  the route left whole, a circle popping up at the hintuan: the trip still lit, no get-off circles',
          seen.lit.length === 1 &&
            seen.lit[0] === litId &&
            seen.pins === 1 &&
            (!want || (seen.off !== null && seen.off < 2)) &&
            seen.dots === 0,
          `${seen.lit.length} lit; ${seen.pins} circle(s), ${seen.off === null ? 'not measured' : Math.round(seen.off) + ' px'} off the hintuan; ${seen.dots} get-off circle(s)`,
        );
        // The rest of the line past the pick, in the card's surface-pale (the
        // owner's ask, 2026-10-12): one stretch, from the hintuan to where the
        // trip goes, right above the lit line; the far end's circle stands over
        // it, a DOM marker (EndTitles), paled too.
        const restLine = seen.rest[0] ?? null;
        const metresApart = (p, q) =>
          Math.hypot(
            (p[0] - q[0]) * 111320 * Math.cos((q[1] * Math.PI) / 180),
            (p[1] - q[1]) * 111320,
          );
        const pale = LOOKS?.byLivery[seen.livery]?.pale ?? null;
        const restAt = seen.order.indexOf('ride-rest-line');
        const litAt = seen.order.indexOf('saved-routes-selected');
        check(
          "  and the rest of its line past the hintuan drawn over it in the card's surface-pale, from there to where the trip goes, right above the lit line",
          seen.rest.length === 1 &&
            (!want ||
              (metresApart(restLine[0], want.at) < 2 &&
                metresApart(restLine[restLine.length - 1], want.end) < 2)) &&
            (!LOOKS || seen.restColour === pale) &&
            restAt === litAt + 1,
          `${seen.rest.length} stretch(es) at rest, in ${seen.restColour}${LOOKS ? ` (the ${seen.livery} card's pale ${pale})` : ''}; the rest layer at ${restAt}, the lit line at ${litAt}`,
        );
        // The dots along the rest ring in its pale, the ones before the pick
        // in the line's colour (the owner's ask, 2026-10-12, with a
        // screenshot of them still in the line's): the rows after the picked
        // one, the rows' order being the line's.
        const paled = seen.stations.filter((s) => s.paled);
        const before = seen.stations.filter((s) => !s.paled);
        const rowsAfter = (await rows.count()) - 1 - pickedIndex;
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
        // The circle where the trip goes sits at the rest's end, in the pale
        // too; the one where it starts wears Start's green, as its pill does (EndTitles).
        const endsPicked = await endRings(page);
        check(
          "  and the circle where the trip goes, at the rest's end, ringed in the pale too, the start's in Start's green",
          endsPicked.circles === 2 &&
            endsPicked.paledRings.length === 1 &&
            endsPicked.paledRings[0] === seen.pale &&
            endsPicked.signed === 1 &&
            endsPicked.signsWorn &&
            endsPicked.rings.length === 0,
          `${endsPicked.circles} circle(s): paled ${endsPicked.paledRings.join(', ') || 'none'} (the pale ${seen.pale}), ${endsPicked.signed} signed, in their sign's colour: ${endsPicked.signsWorn}; unsigned ringed ${endsPicked.rings.join(', ') || 'none'}`,
        );
        // Their names too: outside the ride the Label's Unselected, at 60%,
        // inside it whole (Figma 4200:13645, the owner's ask of 2026-10-16).
        const fades = (names) =>
          [...new Set(names.filter((s) => s.fade !== null).map((s) => s.fade))].join(', ') ||
          'none shown';
        check(
          '  the names outside the ride at 60%, the stations past the hintuan and the end where the trip goes; the ones inside it whole',
          // At least one name read outside the ride and one end each way, so a name that stops showing fails it.
          paled.some((s) => s.fade !== null) &&
            endsPicked.paledFades.length > 0 &&
            endsPicked.fades.length > 0 &&
            paled.every((s) => s.fade === null || s.fade === '0.6') &&
            before.every((s) => s.fade === null || s.fade === '1') &&
            endsPicked.paledFades.every((o) => o === '0.6') &&
            endsPicked.fades.every((o) => o === '1'),
          `stations: ${fades(paled)} past the hintuan, ${fades(before)} before it; ends: ${endsPicked.paledFades.join(', ') || 'none shown'} outside the ride, ${endsPicked.fades.join(', ') || 'none shown'} inside it`,
        );
        if (want) {
          check(
            '  the camera glides it right of the card in the corner, no padding left',
            seen.x > seen.cardRight + 24 &&
              seen.x < seen.right - 16 &&
              seen.y > seen.top + 16 &&
              seen.y < seen.bottom - 16 &&
              seen.padding,
            `at ${Math.round(seen.x)},${Math.round(seen.y)}; the card's right edge ${Math.round(seen.cardRight)}`,
          );
        }
        await pick.click();
        await inState(row, 'rest');
        await hides('[data-testid="hintuan-pin"]');
        const letGo = await page.evaluate(async () => ({
          pins: document.querySelectorAll('[data-testid="hintuan-pin"]').length,
          rest: ((await window.__src('ride-rest'))?.features ?? []).length,
          paled: document.querySelectorAll('[data-testid="station-label"][data-paled]').length,
          paledEnds: window.__ends().filter((e) => e.paled).length,
        }));
        const kmAfter = await cardEl.locator('[data-testid="trip-km"]').innerText();
        check(
          '  a second tap lets it go, its circle and the pale rest too, no dot along it, the Distance tile the whole ride again',
          (await row.getAttribute('data-state')) === 'rest' &&
            letGo.pins === 0 &&
            letGo.rest === 0 &&
            letGo.paled === 0 &&
            letGo.paledEnds === 0 &&
            kmAfter === kmBefore,
          `${letGo.pins} circle(s); ${letGo.rest} stretch(es) at rest, ${letGo.paled} dot(s) and ${letGo.paledEnds} end(s) along it; ${kmAfter}, the whole ${kmBefore}`,
        );
        // Where the trip goes is a button too (the owner's ask, 2026-09-29):
        // picked again, a tap there lets the pick go and glides the map to
        // the line's end, right of the card in the corner.
        const end = await page.evaluate(async (id) => {
          try {
            const { travelLine } = await import('/src/features/routes/model/ride.ts');
            const { fetchIndex } = await import('/src/features/routes/published/fetch-index.ts');
            const { fetchLine } = await import('/src/features/routes/published/fetch-line.ts');
            const m = await fetchIndex();
            const found = m.directions.find((x) => x.id === id);
            const line = travelLine(
              { ...found, shape: (await fetchLine(id)) ?? found.shape },
              m.hotspots,
            );
            return line.length > 1 ? line[line.length - 1] : null;
          } catch {
            return null;
          }
        }, litId);
        await pick.click();
        const wasPicked = (await inState(row, 'selected')) === 'selected';
        await cardEl.locator('[data-testid="trip-destination"] button').click();
        const destination = await cardEl
          .locator('[data-testid="trip-destination"]')
          .getAttribute('data-state');
        await cardsSettled(page);
        const atEnd = await page.evaluate(async (at) => {
          const m = window.__map;
          const c = m.getCanvas().getBoundingClientRect();
          const d = document.querySelector('[data-testid="card"]').getBoundingClientRect();
          const q = at && m.project(at);
          return {
            pins: document.querySelectorAll('[data-testid="hintuan-pin"]').length,
            rest: ((await window.__src('ride-rest'))?.features ?? []).length,
            right: q
              ? c.left + q.x > d.right + 24 && q.x < c.width - 16 && q.y > 16 && q.y < c.height - 16
              : null,
          };
        }, end);
        check(
          "  where the trip goes, tapped, is picked in the hintuan's place, its circle and the pale rest gone, gliding there right of the card",
          wasPicked &&
            (await row.getAttribute('data-state')) === 'rest' &&
            destination === 'selected' &&
            atEnd.pins === 0 &&
            atEnd.rest === 0 &&
            atEnd.right !== false,
          `picked first ${wasPicked}; the destination ${destination}; ${atEnd.pins} circle(s), ${atEnd.rest} stretch(es) at rest; right of the card ${atEnd.right ?? 'not measured'}`,
        );
        // Where it leaves from is picked in the destination's place, no hintuan picked.
        await cardEl.locator('[data-testid="trip-origin"] button').click();
        await inState(cardEl.locator('[data-testid="trip-origin"]'), 'selected');
        const destinationAfter = await cardEl
          .locator('[data-testid="trip-destination"]')
          .getAttribute('data-state');
        const originAfter = await cardEl
          .locator('[data-testid="trip-origin"]')
          .getAttribute('data-state');
        check(
          "  where it leaves from, tapped, is picked in the destination's place",
          destination === 'selected' && destinationAfter === 'rest' && originAfter === 'selected',
          `the destination ${destination} → ${destinationAfter}, the origin ${originAfter}`,
        );
        // Picked again, for ✕ to let go.
        await pick.click();
        await inState(row, 'selected');
      }
      await closeCard();
      await hides('[data-testid="card"]');
      const after = await until(litNow, (lit) => lit.length === 0, 2000);
      check('  closing the card lights nothing again', after.length === 0, JSON.stringify(after));
      // With picking off nothing was picked, so there is nothing to let go.
      if (isPickingOff) {
        console.log(
          'SKIP  closing the card lets a picked hintuan go: picking is off in this build (VITE_RIDE_PICKS)',
        );
      } else {
        const pickAfter = await page.evaluate(async () => ({
          pins: document.querySelectorAll('[data-testid="hintuan-pin"]').length,
          rest: ((await window.__src('ride-rest'))?.features ?? []).length,
        }));
        check(
          '  and lets a picked hintuan go, its circle and the pale rest too',
          pickAfter.pins === 0 && pickAfter.rest === 0,
          `${pickAfter.pins} circle(s), ${pickAfter.rest} stretch(es) at rest`,
        );
      }
    }
  }
}

// 5. Housekeeping: no storage, no OSRM calls, no errors.
const lsCount = await page.evaluate(() => Object.keys(localStorage).length);
check('localStorage stays empty', lsCount === 0, lsCount ? `${lsCount} key(s)` : '');
check('no request to router.project-osrm.org', !osrmHit);
// Since step 5 the public map is one published map; the database is never asked.
check('no request to the database (*.supabase.co)', !supabaseHit);
check(
  'the map came from /data/index.v6.json, fetched once and served',
  mapFileStatuses.length === 1 && (mapFileStatuses[0] === 200 || mapFileStatuses[0] === 304),
  `${mapFileStatuses.length} response(s): ${mapFileStatuses.join(', ') || 'none'}`,
);

// The stations' entrances cost nothing while the published map marks none, at any zoom above.
check(
  "no entrance marked on the published map, none of the entrances' code asked for",
  entrancesAsked === 0 ||
    JSON.parse(readFileSync('public/data/index.v6.json', 'utf8')).stops.some(
      (stop) => stop.entry_points?.length > 0,
    ),
  `${entrancesAsked} request(s)`,
);

// 6. The Map Style card's Location Labels switch: the last part's, on a page of its own, as its choice
// is kept in the storage section 5 holds empty. Only the basemap's labels go; ours stay.
if (RUNS_ONE_OFFS) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await nodeFetch(p);
  p.on('pageerror', (e) => errors.push(String(e)));
  const waitForMap = (q) =>
    q.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
  await p.goto(`${BASE}/`, { waitUntil: 'load' });
  await waitForMap(p);
  await mapIdle(p);
  await checkLocationLabels(p, {
    check,
    prefix: 'public map',
    waitForMap,
    isOnByDefault: true,
    key: 'para.location-labels.v2',
  });
  await p.close();
}

// 7. A load that fails: never a blank page, but a problem toast at the top with Try again, which
// reads the map again; it loads, and the toast has gone.
if (RUNS_ONE_OFFS) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await nodeFetch(p);
  p.on('pageerror', (e) => errors.push(String(e)));
  let isFailing = true;
  await p.route(/\/data\/index\.v6\.json/, (route) =>
    isFailing ? route.abort('internetdisconnected') : route.continue(),
  );
  await p.goto(`${BASE}/`, { waitUntil: 'load' });
  const toast = p.locator('[data-testid="toast"]');
  const toastWords = async () => ((await toast.count()) ? await toast.innerText() : '');
  const said = await until(
    toastWords,
    (words) => words.includes('The routes could not load'),
    20000,
  );
  check(
    'a load that fails says so in one problem toast, with Try again',
    said.includes('The routes could not load') &&
      (await toast.count()) === 1 &&
      (await toast.getByRole('button', { name: 'Try again' }).count()) === 1,
    said || 'no toast',
  );
  check(
    '  a screen reader hears it at once',
    ((await p.getByRole('alert').textContent()) ?? '').includes('The routes could not load'),
  );
  isFailing = false;
  if ((await toast.count()) === 1) await toast.getByRole('button', { name: 'Try again' }).click();
  const loaded = await until(
    async () => ({
      directions: Number(await p.locator('[data-directions]').getAttribute('data-directions')),
      toasts: await toast.count(),
    }),
    (now) => now.directions > 0 && now.toasts === 0,
    20000,
  );
  check(
    '  Try again loads the routes, and the toast goes',
    loaded.directions > 0 && loaded.toasts === 0,
    `${loaded.directions} direction(s), ${loaded.toasts} toast(s)`,
  );
  await p.close();
}

// 8. The stations' entrances (.scratch/entry-points-and-bounds, tickets 09 and 10), on made-up ones.
if (RUNS_ONE_OFFS) {
  const { variants } = JSON.parse(readFileSync('public/data/index.v6.json', 'utf8'));
  /** A point where a tap means one route alone, on a route whose own row `isWanted`. */
  const tapPointOn = (isWanted) => {
    const ids = new Set(variants.filter((v) => isWanted(v.route)).map((v) => v.route_id));
    const among = snapshot.routes.filter((r) => ids.has(r.routeId));
    return findVertexOutsideHotspots(snapshot.routes, snapshot.polys, among);
  };
  const trainAt = tapPointOn((route) => route.route_code === 'LRT-2');
  const roadAt = tapPointOn((route) => route.mode === 'jeepney');
  if (trainAt && roadAt) await checkStationEntrances(b, { check, errors, trainAt, roadAt });
  else skip("the stations' entrances", 'no point where a tap means the LRT-2 or a jeep alone');
}

check(
  'no page errors',
  errors.length === 0,
  // Only with an error: a tile the basemap answers 404 is no page error of its own.
  errors.length === 0
    ? ''
    : [...errors.slice(0, 2), ...failedLoads.slice(0, 5).map((load) => `failed: ${load}`)].join(
        ' | ',
      ),
);

await b.close();
tally();
