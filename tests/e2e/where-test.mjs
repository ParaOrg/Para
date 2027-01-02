// The LocatorButton on the public map (src/features/locator/use-locator.ts,
// locator-rules.ts, locator.tsx, locator-button.tsx,
// locator-indicator-overlay.tsx, locator-on-map.tsx — the owner's 3870:5408
// rules, 2026-10-01), driven by a pretend GPS. Playwright's
// geolocation emulation feeds the browser's own watchPosition, so the app's
// code path is the real one — except for the GPS that never has a fix, which
// stands in for navigator.geolocation itself, and the compass, a
// `deviceorientationabsolute` event sent as a phone's sensor would.
//
//   node tests/e2e/where-test.mjs                against http://localhost:5173
//   PARA_NO_TILES=1 node tests/e2e/where-test.mjs   no basemap tiles (a sandbox)
//   PARA_VIDEO=out/  node tests/e2e/where-test.mjs  also records the run as out/where-am-i.webm
//
// What it proves: the button shows LocationOff at the map's foot and
// there is no overlay until asked; asking shows the overlay at the fix over
// a circle the size of its accuracy, and brings the camera to it 200 m on the scale bar
// across, north up (TrackedLocation); the routes near them rest at the middle, a tap on the
// empty map closing nothing, and keep them in one place as the list changes; one opened shows the
// walk to where it is boarded and its line split there, Vice Versa turning it; a walk with no compass draws
// no beam and the camera follows; a drag lets go (TrackOwnLocation), the routes near then
// following the middle of the map in sight out at a city's zoom, a ghost on it with no ring,
// out of their own dot, see-through mid-drag and solid at rest, their dot dead meanwhile, and a
// tap comes back, the ghost flying home into the dot before it comes alive; the
// next tap turns the camera the way the compass says, 200 m on the bar, at the
// chosen view's tilt (TracksTheMapBasedOnCompassFacing), and turns with it; the
// next puts north up again, and the next turns it again; an app camera move lets go; a route
// tapped draws the dot's gaze, and the card it opened set to another height
// while the camera follows keeps the camera on the commuter; a browser
// that refuses says so in one toast, however often tapped, and ✕ closes it;
// a GPS with no fix says so without a second watch;
// with no compass read, TrackedLocation's tap only comes back;
// and with a mouse there is no compass, the button sitting bottom right, and once the map is
// moved the routes near follow the middle of the screen, the panel on the left drawn over it.
// Also the sheet: the map follows it, and it and its list are one scroll, up from Low into the list
// and back, by a flick, a slow drag and with less motion asked for; the keyboard never moves it.
// And its full height: the top of the screen, no map over it and no handle, the field under the
// status bar, and a way down for a screen reader.
// And the button's three looks by the keyboard, each said aloud; by an iPhone, which asks for its
// compass in the tap that would turn the map; and with less motion asked for, turning in steps.
import { chromium } from 'playwright';
import { mkdirSync, renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  BASE,
  bareStyle,
  cardsSettled,
  emptyMapPoint,
  harness,
  mapIdle,
  tripBack,
} from './lib/harness.mjs';

const NO_TILES = !!process.env.PARA_NO_TILES;
const VIDEO = process.env.PARA_VIDEO;

const { check, tally } = harness();

// Tala, on Quirino Highway. Metres to degrees at this latitude.
const P0 = { longitude: 121.0603, latitude: 14.7351 };
const M_LAT = 1 / 111_000;
const M_LNG = 1 / (111_000 * Math.cos((P0.latitude * Math.PI) / 180));
const east = (p, m) => ({ longitude: p.longitude + m * M_LNG, latitude: p.latitude });
const north = (p, m) => ({ longitude: p.longitude, latitude: p.latitude + m * M_LAT });

const b = await chromium.launch();
const stubTiles = (page) => NO_TILES && bareStyle(page);
/**
 * The public map open and idle. `allowAfter`: location allowed only once it is, so the locator
 * waits for its tap: a browser that allows it already from the start locates at once
 * (useFirstLook), checked on its own at the end.
 */
const open = async (page, { allowAfter = false } = {}) => {
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
  await mapIdle(page);
  if (allowAfter) await page.context().grantPermissions(['geolocation']);
};
const overlay = (page) => page.locator('[data-testid="locator-overlay"]');
const attr = async (page, name) => overlay(page).first().getAttribute(name);
const camera = (page) =>
  page.evaluate(() => {
    const m = window.__map;
    const c = m.getCenter();
    return {
      longitude: c.lng,
      latitude: c.lat,
      zoom: m.getZoom(),
      pitch: m.getPitch(),
      bearing: m.getBearing(),
    };
  });
/** The walk to a route opened from Routes near: its line, whether drawn lighter, and why straight. */
const walkOn = (page) =>
  page.evaluate(async () => {
    const map = window.__map;
    const feature = (await map?.getSource('walk-to-board')?.getData())?.features?.[0];
    const opacity = map?.getLayer('walk-to-board-line')
      ? map.getPaintProperty('walk-to-board-line', 'line-opacity')
      : null;
    return {
      line: feature?.geometry.coordinates ?? [],
      isLighter: typeof opacity === 'number' && opacity < 1,
      because: feature?.properties?.straightBecause ?? null,
    };
  });
/**
 * What the street walk had to go on round `start` and `end` (walkWaysAround): the zoom, the
 * basemap's sources and the one its streets come from, how many street features each zoom's tiles
 * hold, and whether the deepest loaded at both ends are.
 */
const streetsAround = (page, start, end) =>
  page.evaluate(
    ([a, b]) => {
      const map = window.__map;
      const style = map.getStyle();
      const streetSources = [
        ...new Set(
          style.layers.filter((l) => l['source-layer'] === 'transportation').map((l) => l.source),
        ),
      ];
      const features = map.getSource('openmaptiles')
        ? map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })
        : [];
      const byZoom = {};
      for (const f of features) byZoom[f._z] = (byZoom[f._z] ?? 0) + 1;
      const z = features.reduce((deep, f) => Math.max(deep, f._z), 14);
      const deepest = new Set(features.filter((f) => f._z === z).map((f) => `${f._x}/${f._y}`));
      const tileOf = ([lng, lat]) => {
        const n = 2 ** z;
        const rad = (lat * Math.PI) / 180;
        const x = Math.floor(((lng + 180) / 360) * n);
        const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
        return `${x}/${y}`;
      };
      return {
        zoom: Math.round(map.getZoom() * 100) / 100,
        sources: Object.keys(style.sources),
        streetSources,
        byZoom,
        endsLoaded: [deepest.has(tileOf(a)), deepest.has(tileOf(b))],
      };
    },
    [start, end],
  );
/** Where the fix is on the screen, against where the camera aims (the map's centre, offset clear of any card). */
const onScreen = (page, p) =>
  page.evaluate(
    ([lng, lat]) => {
      const m = window.__map;
      const at = m.project([lng, lat]);
      const c = m.getContainer();
      return { x: at.x, y: at.y, w: c.clientWidth, h: c.clientHeight };
    },
    [p.longitude, p.latitude],
  );
/** Whether the overlay sits on fix `p`, as the map draws it there: the fix has come in. */
const overlayOn = async (page, p) => {
  const box = await overlay(page)
    .first()
    .boundingBox()
    .catch(() => null);
  if (!box) return false;
  const at = await page.evaluate(
    ([lng, lat]) => {
      const q = window.__map.project([lng, lat]);
      const r = window.__map.getContainer().getBoundingClientRect();
      return { x: r.left + q.x, y: r.top + q.y };
    },
    [p.longitude, p.latitude],
  );
  return Math.hypot(box.x + box.width / 2 - at.x, box.y + box.height / 2 - at.y) < 4;
};
/**
 * The ghost at the middle in sight (MiddleInSight), once drawn: how far it is from `p` on the
 * screen, its size, whether it stands alone, with no border or shading round it as a ring, and
 * whether a tap on it reaches the map under it.
 */
const middleDot = (page, p) =>
  page.evaluate(
    ([lng, lat]) => {
      const dot = document.querySelector('[data-testid="middle-in-sight-dot"]');
      const box = dot?.parentElement;
      if (!dot || !box || !dot.checkVisibility({ visibilityProperty: true })) return null;
      const r = dot.getBoundingClientRect();
      const canvas = window.__map.getContainer().getBoundingClientRect();
      const at = window.__map.project([lng, lat]);
      const off = Math.hypot(
        r.left + r.width / 2 - canvas.left - at.x,
        r.top + r.height / 2 - canvas.top - at.y,
      );
      const [dotLook, boxLook] = [getComputedStyle(dot), getComputedStyle(box)];
      return {
        off: Math.round(off * 10) / 10,
        size: [r.width, r.height],
        isAlone:
          box.children.length === 1 &&
          dotLook.borderTopWidth === '0px' &&
          boxLook.borderTopWidth === '0px' &&
          boxLook.backgroundColor === 'rgba(0, 0, 0, 0)',
        isTapThrough:
          dotLook.pointerEvents === 'none' &&
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== dot,
      };
    },
    [p.longitude, p.latitude],
  );
const isDotOn = (dot) =>
  dot?.off <= 2 && dot.size[0] === 24 && dot.size[1] === 24 && dot.isAlone && dot.isTapThrough;
/**
 * How far the fix is from where the camera following it keeps it: the map's centre, or with a
 * docked sheet up (a card, the list, the routes near at the middle) the middle of the map left
 * above the sheet, as clearOfRects (sheet-room.ts) puts it.
 */
const centred = async (page, p) => {
  const s = await onScreen(page, p);
  const top = await page.evaluate(() => {
    const sheet = document.querySelector('[data-floats]:not([hidden])');
    const map = window.__map.getContainer().getBoundingClientRect();
    return sheet ? sheet.getBoundingClientRect().top - map.top : null;
  });
  if (top === null) return Math.hypot(s.x - s.w / 2, s.y - s.h / 2);
  return Math.hypot(s.x - s.w / 2, s.y - top / 2);
};
/** The zoom at which the map's scale bar reads `metres` per 100 px here: the app's zoomForScale, worked out independently. */
const zoomFor = (page, metres) =>
  page.evaluate(
    ([metres, lat]) =>
      Math.log2((40075016.686 * Math.cos((lat * Math.PI) / 180) * 100) / (512 * metres)),
    [metres, P0.latitude],
  );
const apart = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const until = async (cond, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await cond()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return await cond();
};
/** A phone's compass, facing `heading`: Chrome's absolute orientation, alpha counter-clockwise from north. */
const face = (page, heading) =>
  page.evaluate((h) => {
    window.dispatchEvent(
      new DeviceOrientationEvent('deviceorientationabsolute', {
        alpha: (360 - h) % 360,
        beta: 0,
        gamma: 0,
        absolute: true,
      }),
    );
  }, heading);
/**
 * Where the dot's eyes look on the screen once their turn has ended: the way
 * they are moved from where they are drawn, in degrees clockwise from up
 * (null when they are not moved), with what the dot says it looks at and their
 * animation. A face that holds the eyes off the middle is in both readings,
 * so it drops out. Measured off the drawn boxes, so the map's bearing and tilt are
 * in it as a commuter sees them.
 */
const eyesOnScreen = (page) =>
  page.evaluate(async () => {
    const dot = document.querySelector('[data-testid="locator-overlay"] .locator-dot');
    const look = dot?.querySelector('.locator-look');
    const eyes = dot?.querySelector('.locator-eyes');
    if (!dot || !look || !eyes) return null;
    const turns = look.getAnimations().filter((a) => a.transitionProperty === 'translate');
    await Promise.allSettled(turns.map((a) => a.finished));
    const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    // The two eyes' own middle, on the screen.
    const eyesAt = () => {
      const [a, b] = [...eyes.querySelectorAll('.locator-eye')].map((e) =>
        mid(e.getBoundingClientRect()),
      );
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    // Where they look, less where they sit as drawn (a little above the
    // middle): the same eyes with the look's offset taken away for a moment.
    const [ex, ey] = eyesAt();
    const was = [dot.style.getPropertyValue('--gaze-x'), dot.style.getPropertyValue('--gaze-y')];
    look.style.transition = 'none';
    dot.style.setProperty('--gaze-x', '0px');
    dot.style.setProperty('--gaze-y', '0px');
    const [dx, dy] = eyesAt();
    dot.style.setProperty('--gaze-x', was[0]);
    dot.style.setProperty('--gaze-y', was[1]);
    look.style.transition = '';
    const off = Math.hypot(ex - dx, ey - dy);
    // The face's own place for the eyes, looking and not: the same but for
    // the glance, whose eyes come to the middle to look.
    const faceTransform = getComputedStyle(eyes).transform;
    const lookAttr = dot.getAttribute('data-look');
    eyes.style.transition = 'none';
    dot.removeAttribute('data-look');
    const restingTransform = getComputedStyle(eyes).transform;
    if (lookAttr !== null) dot.setAttribute('data-look', lookAttr);
    eyes.style.transition = '';
    return {
      look: dot.dataset.look ?? null,
      gaze: dot.dataset.gaze ?? null,
      deg:
        off < 0.5 ? null : Math.round(((Math.atan2(ex - dx, dy - ey) * 180) / Math.PI + 360) % 360),
      animation: getComputedStyle(eyes).animationName,
      face: dot.dataset.face,
      faceKept: dot.dataset.face === 'glance' || faceTransform === restingTransform,
      at: [Math.round((ex - dx) * 10) / 10, Math.round((ey - dy) * 10) / 10],
    };
  });

/**
 * The faces that hold the eyes still of their own (locator.css): dozing and glaring. Their eyes have no animation whether or not anything is looked at.
 */
const STILL_EYED_FACES = new Set(['sleepy', 'glare', 'huff']);
/**
 * The eyes left to the face, as with no heading and no pick: nothing looked at, so not moved,
 * and looking about as the face does, still only on a face that holds them still.
 */
const eyesWander = (eyes) =>
  eyes?.look === null &&
  eyes.gaze === null &&
  eyes.deg === null &&
  (eyes.animation !== 'none' || STILL_EYED_FACES.has(eyes.face));

// ---------------------------------------------------------- a granted commuter, on a phone
if (VIDEO) mkdirSync(VIDEO, { recursive: true });
const ctx = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  geolocation: { ...P0, accuracy: 30 },
  ...(VIDEO ? { recordVideo: { dir: VIDEO, size: { width: 390, height: 844 } } } : {}),
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await stubTiles(page);
await open(page, { allowAfter: true });

const button = page.locator('[data-testid="where"]');
const mode = () => button.getAttribute('data-mode');
check(
  'the button is there, LocationOff, with no overlay on the map',
  (await button.getAttribute('data-state')) === 'off' &&
    (await mode()) === 'LocationOff' &&
    (await overlay(page).count()) === 0,
);
check('it says what it does', (await button.getAttribute('aria-label')) === 'Turn on my location');
// With nothing open the explore cards stand along the bottom, and the button 16 over them
// (FirstTime, 4848:33680).
await page.getByTestId('explore-cards').waitFor();
const foot = await page.evaluate(() => {
  const b = document.querySelector('[data-testid="where"]').getBoundingClientRect();
  const m = window.__map.getContainer().getBoundingClientRect();
  const cards = document.querySelector('[data-testid="explore-cards"]').getBoundingClientRect();
  return { overCards: cards.top - b.bottom, right: m.right - b.right };
});
check(
  '  bottom right, alone, 16 over the explore cards and 16 in (4885:44805)',
  Math.abs(foot.overCards - 16) <= 1 && Math.abs(foot.right - 16) <= 1,
  JSON.stringify(foot),
);

// From the city: the map opens at about 1 km, so it is taken out first, for the tap's rule from
// further out than 2 km on the scale bar.
await page.evaluate(() => {
  window.__map.jumpTo({ zoom: 11 });
});
await mapIdle(page);
await button.click();
check(
  'a tap shows the overlay',
  await until(async () => (await overlay(page).count()) === 1, 8000),
);
// Its moods (locator-mood.ts, the owner's ask of 2026-10-01): glad as the location comes.
const dotMood = () => overlay(page).locator('.locator-dot').first().getAttribute('data-mood');
check(
  '  the dot glad as the location comes',
  (await dotMood()) === 'happy',
  `mood ${await dotMood()}`,
);
// The camera's flight to the fix over.
await until(async () => (await attr(page, 'data-accuracy-m')) === '30');
await mapIdle(page);
check(
  '  at 30 m accuracy',
  (await attr(page, 'data-accuracy-m')) === '30',
  `${await attr(page, 'data-accuracy-m')} m`,
);
// The map's own scale, measured: 100 m east of the fix on Web Mercator's
// sphere, projected. A constant here once agreed with the app's wrong one
// (the 256 px figure) and the halo was half its size unnoticed.
const measuredMpp = () =>
  page.evaluate(
    ([lng, lat]) => {
      const east = 100 / (111319.49079 * Math.cos((lat * Math.PI) / 180));
      const a = window.__map.project([lng, lat]),
        b = window.__map.project([lng + east, lat]);
      return 100 / Math.hypot(b.x - a.x, b.y - a.y);
    },
    [P0.longitude, P0.latitude],
  );
const haloPx = Number(await attr(page, 'data-halo-px'));
const mpp = await measuredMpp();
check(
  '  its circle is the accuracy, 40 m at the least, in pixels at this zoom',
  Math.abs(haloPx - (2 * 40) / mpp) <= 3,
  `${haloPx} px for 80 m across, ${mpp.toFixed(2)} m/px`,
);
// The routes near come up at the middle as it lands, and the camera keeps the commuter above them.
await until(async () => (await centred(page, P0)) < 4);
await mapIdle(page);
let cam = await camera(page);
const trackedZoom = await zoomFor(page, 200);
check(
  '  the camera came to it from the city, further out than 2 km on the scale bar: in to 200 m, north up',
  (await centred(page, P0)) < 4 &&
    Math.abs(cam.zoom - trackedZoom) < 0.05 &&
    cam.pitch < 0.5 &&
    Math.abs(cam.bearing) < 0.5,
  `${(await centred(page, P0)).toFixed(1)} px off, zoom ${cam.zoom.toFixed(2)} for ${trackedZoom.toFixed(2)}, pitch ${cam.pitch.toFixed(1)}, bearing ${cam.bearing.toFixed(1)}`,
);
check(
  '  the button: TrackedLocation',
  (await mode()) === 'TrackedLocation' && (await button.getAttribute('data-state')) === 'on',
  `${await mode()}`,
);
// The camera on them, the routes near them rest at the middle (NearbySheet), as the route list
// opens: its sheet, a card a route nearest first with no title or footnote of their own, then Help
// make Para better, and no Ways to explore. Read child by child.
const nearShape = () =>
  page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="near"]:not([hidden])');
    const near = sheet?.querySelector('[data-testid="nearby-routes"]');
    if (!near) return null;
    const last = near.parentElement?.lastElementChild;
    return {
      children: [...near.children].map((el) =>
        el.tagName === 'H2' && el.classList.contains('sr-only')
          ? 'sr-heading'
          : (el.getAttribute('data-testid') ?? el.tagName),
      ),
      rows: near.querySelectorAll('[data-testid="near-item"]').length,
      // The routes listed, in their order: a jeep's line keeps it near over a long way, so the
      // list can change by its order alone.
      order: [...near.querySelectorAll('[data-testid="near-item"]')]
        .map((el) => (el.textContent ?? '').slice(0, 60))
        .join('|'),
      isDonationLast: last !== near && /Help make Para better/.test(last?.textContent ?? ''),
    };
  });
/** The routes near's sheet: its snap, and the share of the map it shows. */
const nearRest = () =>
  page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="near"]:not([hidden])');
    const host = sheet?.offsetParent?.getBoundingClientRect();
    if (!host) return null;
    const share = (host.bottom - sheet.getBoundingClientRect().top) / host.height;
    return { snap: sheet.dataset.snap, share: Math.round(share * 1000) / 1000 };
  });
const restsMid = (rest) => rest?.snap === 'free' && Math.abs(rest.share - 0.45) < 0.01;
const waysToExplore = page.getByRole('heading', { name: 'Ways to explore our app' });
await until(async () => !!(await nearShape())?.children.includes('near-origin'), 8000);
await until(async () => restsMid(await nearRest()));
check(
  '  the routes near them rest at the middle, as the route list opens',
  restsMid(await nearRest()),
  JSON.stringify(await nearRest()),
);
const shape = await nearShape();
check(
  '  a card for each route near them, Help make Para better last; no Ways to explore, no middle dot; a screen reader told they are near them',
  shape?.children[0] === 'sr-heading' &&
    shape.children.length > 1 &&
    shape.children.slice(1).every((child) => child === 'near-origin') &&
    shape.isDonationLast &&
    (await waysToExplore.count()) === 0 &&
    !(await page.getByTestId('middle-in-sight-dot').isVisible()) &&
    (await page.getByTestId('near-from').textContent()) === 'Routes near you',
  JSON.stringify(shape),
);
// It rests on the map: a tap on the empty map above it closes nothing and moves it nowhere.
const emptyAt = await emptyMapPoint(page);
if (!emptyAt) {
  check('  a tap on the empty map leaves it resting', false, 'no empty map in sight');
} else {
  await page.mouse.click(emptyAt.x, emptyAt.y);
  await page.waitForTimeout(600);
  check(
    '  a tap on the empty map leaves it resting',
    restsMid(await nearRest()) &&
      (await page.locator('[data-testid="chooser"]:not([hidden])').count()) === 0,
    `${JSON.stringify(await nearRest())} after a tap at ${Math.round(emptyAt.x)},${Math.round(emptyAt.y)}`,
  );
}
// As the commuter walks, the routes near change and the sheet stays where it rests: the camera
// keeps them in one place on the screen however many routes are listed.
const seen = [];
for (const at of [P0, east(P0, 250), north(P0, 250), east(P0, -250), north(P0, -250), P0]) {
  await ctx.setGeolocation({ ...at, accuracy: 30 });
  await until(() => overlayOn(page, at), 8000);
  await until(async () => (await nearShape()) !== null && (await centred(page, at)) < 4, 8000);
  await mapIdle(page);
  const shown = await nearShape();
  if (!shown) continue;
  const s = await onScreen(page, at);
  seen.push({
    rows: shown.rows,
    order: shown.order,
    x: Math.round(s.x),
    y: Math.round(s.y),
    rest: await nearRest(),
  });
}
check(
  '  the list changes under them, and they stay where they were on the screen, the sheet too',
  new Set(seen.map((v) => v.order)).size > 1 &&
    seen.every(
      (v) => Math.abs(v.x - seen[0].x) <= 2 && Math.abs(v.y - seen[0].y) <= 2 && restsMid(v.rest),
    ),
  JSON.stringify(seen.map(({ rows, order, x, y }) => ({ rows, first: order.split('|')[0], x, y }))),
);
// With nothing within 400 m the explore cards come back, and with routes near again they go.
// North 1 km of Tala the nearest hotspot is over 900 m away.
const nearRoutes = page.getByTestId('nearby-routes');
const nearShown = async () => [await waysToExplore.count(), await nearRoutes.count()].join(' ');
await ctx.setGeolocation({ ...north(P0, 1000), accuracy: 30 });
check(
  '  nothing near: Ways to explore comes back, and no routes near',
  await until(async () => (await nearShown()) === '1 0', 8000),
  await nearShown(),
);
await ctx.setGeolocation({ ...P0, accuracy: 30 });
check(
  '  back by routes: they rest at the middle again',
  (await until(async () => (await nearShown()) === '0 1', 8000)) &&
    (await until(async () => restsMid(await nearRest()))),
  `${await nearShown()}, ${JSON.stringify(await nearRest())}`,
);
// A route near opened and its trip closed: the trip gives the focus back to the row it was opened
// from, the routes near kept behind it as the route list is.
const tripUp = page.locator('[data-testid="card"]:not([hidden])');
let focusBack;
{
  const row = page.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]').first();
  // Tapped, as a commuter does: focus from the keyboard would raise the sheet to full first.
  await row.click();
  await until(async () => (await tripUp.count()) > 0, 3000);
  await cardsSettled(page).catch(() => {});
  await tripBack(page).click();
  await until(async () => (await tripUp.count()) === 0, 3000);
  await until(async () => restsMid(await nearRest()));
  focusBack = {
    isOnRow: await row.evaluate((el) => el === document.activeElement),
    rest: await nearRest(),
    active: await page.evaluate(
      () => document.activeElement?.dataset?.testid ?? document.activeElement?.tagName,
    ),
  };
}
check(
  "  a route near's trip closed by its back button: the focus is back on its row, the sheet where it rested",
  focusBack.isOnRow && restsMid(focusBack.rest),
  JSON.stringify(focusBack),
);
await until(async () => (await centred(page, P0)) < 4);
await mapIdle(page);

// A route near opened from them (useFromYou): a dotted walk from their place to where the route is
// boarded, along the streets the tiles hold or straight and lighter, its time at 80 m a minute, the
// line behind that place in the trip's pale, the camera on the walk above the sheet; Vice Versa
// splits the other direction, the walk going from the same place to where that one is boarded; and
// closed, the camera is back on them, following. Read off the map's own sources. The walk ends on
// the kerb on the right of travel, KERB_M out from the line (kerb.ts), a little past the 400 m its
// place is measured to.
const lines = (id) =>
  page.evaluate(async (id) => {
    const data = await window.__map?.getSource(id)?.getData();
    return (data?.features ?? []).flatMap((f) =>
      f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates],
    );
  }, id);
/** Metres between two points here, flat. */
const metres = (a, b) => Math.hypot((a[0] - b[0]) / M_LNG, (a[1] - b[1]) / M_LAT);
/** Metres from `p` to the nearest point of any of `paths`. */
const offPaths = (p, paths) => {
  let best = Infinity;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const [a, c] = [path[i - 1], path[i]];
      const [dx, dy] = [(c[0] - a[0]) / M_LNG, (c[1] - a[1]) / M_LAT];
      const [px, py] = [(p[0] - a[0]) / M_LNG, (p[1] - a[1]) / M_LAT];
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(px - t * dx, py - t * dy));
    }
  return best;
};
/** How far out from its line a road route is boarded (KERB_M, kerb.ts), and the room either side. */
const KERB = { m: 6, within: 2 };
/**
 * Whether `p` is the kerb of `path`'s end, the way behind a split, which runs into it: KERB.m out,
 * on the right of travel.
 */
const onKerb = (path, p) => {
  const [a, c] = [path.at(-2) ?? path[0], path.at(-1)];
  const [dx, dy] = [(c[0] - a[0]) / M_LNG, (c[1] - a[1]) / M_LAT];
  const [rx, ry] = [(p[0] - c[0]) / M_LNG, (p[1] - c[1]) / M_LAT];
  return Math.abs(metres(c, p) - KERB.m) < KERB.within && dx * ry - dy * rx < 0;
};
/** Whether a point is on the map in sight, above the sheet on show. */
const inSight = (p) =>
  page.evaluate(([lng, lat]) => {
    const at = window.__map.project([lng, lat]);
    const map = window.__map.getContainer().getBoundingClientRect();
    const sheet = document.querySelector('[data-floats]:not([hidden])')?.getBoundingClientRect();
    return (
      at.x >= 0 && at.x <= map.width && at.y >= 0 && at.y <= (sheet?.top ?? map.bottom) - map.top
    );
  }, p);
const closeCards = async () => {
  for (let i = 0; i < 3 && (await tripUp.count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
};
let fromYou = null;
/**
 * What the from-you view draws besides the walk's line: its feet, the ring where it ends, the way
 * behind over the trip's pale and its colour, and whether the other routes' resting line is on.
 */
const fromYouLook = () =>
  page.evaluate(async () => {
    const map = window.__map;
    const ring = (await map.getSource('walk-to-board-end')?.getData())?.features ?? [];
    const behind = (await map.getSource('from-you-behind')?.getData())?.features ?? [];
    return {
      hasFeet: !!map.getLayer('walk-to-board-feet') && map.hasImage('walk-foot'),
      ring: ring[0]?.geometry.coordinates ?? null,
      behind: behind.length,
      behindColour: map.getLayer('from-you-behind-line')
        ? map.getPaintProperty('from-you-behind-line', 'line-color')
        : null,
      othersOn: map.getPaintProperty('saved-routes-line', 'line-layer-opacity') ?? 1,
    };
  });
/** The walk's line and whether it is drawn lighter (no walk along the streets found). */
const walkNow = () => walkOn(page);
/** The pale and the walk once both hold still: the trip's full line and the street walk come late. */
const settledSplit = async () => {
  // The street walk is looked for once the camera stops: more than its ends, or straight and lighter.
  await until(async () => {
    const { line, isLighter } = await walkNow();
    return line.length > 2 || (line.length === 2 && isLighter);
  }, 8000);
  let now = { pale: await lines('ride-rest'), walk: await walkNow() };
  for (let held = 0, tries = 0; held < 3 && tries < 24; tries++) {
    await page.waitForTimeout(250);
    const next = { pale: await lines('ride-rest'), walk: await walkNow() };
    held = JSON.stringify(next) === JSON.stringify(now) ? held + 1 : 0;
    now = next;
  }
  return now;
};
for (let i = 0; i < 6 && fromYou === null; i++) {
  const row = page.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]').nth(i);
  if (!(await row.count())) break;
  await row.click();
  if (!(await until(async () => (await tripUp.count()) > 0, 3000))) break;
  await cardsSettled(page).catch(() => {});
  await mapIdle(page);
  const { pale, walk } = await settledSplit();
  const flip = tripUp.getByTestId('trip-ends-switch');
  if (
    walk.line.length >= 2 &&
    pale.length > 0 &&
    (await flip.count()) &&
    (await flip.isEnabled())
  ) {
    const time = await page.getByTestId('walk-time').textContent();
    const sighted = [await inSight(walk.line[0]), await inSight(walk.line.at(-1))];
    const streets = await streetsAround(page, walk.line[0], walk.line.at(-1));
    const look = await fromYouLook();
    await flip.click();
    // Turned once where the way behind left from is no longer on the pale.
    await until(async () => {
      const turned = await lines('ride-rest');
      return turned.length > 0 && offPaths(pale[0][0], turned) > 30;
    }, 5000);
    const after = await settledSplit();
    fromYou = {
      walk,
      pale,
      time,
      sighted,
      streets,
      look,
      turned: after.pale,
      walkAfter: after.walk,
    };
  }
  await closeCards();
  await until(async () => restsMid(await nearRest()), 3000);
  if (fromYou) fromYou.othersOnAfter = (await fromYouLook()).othersOn;
}
/** Metres along a line, flat. */
const along = (line) => line.slice(1).reduce((sum, p, k) => sum + metres(line[k], p), 0);
/** Whether `time` is the walk's at 80 m a minute, allowing for the walk's own reckoning of metres. */
const timeFits = (time, m) =>
  [0.97, 1, 1.03].some((k) => time === `${Math.max(1, Math.round((m * k) / 80))} min walk`);
const P0_AT = [P0.longitude, P0.latitude];
const walkLine = fromYou?.walk.line ?? [];
const walkM = along(walkLine);
check(
  '  a route near opened: a walk from their place to where it is boarded, its time at 80 m a minute',
  !!fromYou &&
    metres(walkLine[0], P0_AT) < 5 &&
    metres(walkLine[0], walkLine.at(-1)) <= 450 &&
    timeFits(fromYou.time, walkM),
  JSON.stringify(fromYou && { walk: walkLine, walkM: Math.round(walkM), time: fromYou.time }),
);
check(
  '  the walk along the streets, or straight and drawn lighter when none is found',
  !!fromYou && (walkLine.length > 2 ? !fromYou.walk.isLighter : fromYou.walk.isLighter),
  JSON.stringify(
    fromYou && {
      points: walkLine.length,
      isLighter: fromYou.walk.isLighter,
      because: fromYou.walk.because,
      streets: fromYou.streets,
    },
  ),
);
check(
  '  the line behind that place in the pale, the walk at its kerb on the right; the camera on the walk, above the sheet',
  !!fromYou &&
    fromYou.pale.some((path) => onKerb(path, walkLine.at(-1))) &&
    fromYou.sighted.every(Boolean),
  JSON.stringify(fromYou && { ends: fromYou.pale.map((p) => p.at(-1)), sighted: fromYou.sighted }),
);
check(
  '  the walk in footprints with a ring where it is boarded, the way behind in its own paler colour, the other routes off the map',
  !!fromYou &&
    fromYou.look.hasFeet &&
    !!fromYou.look.ring &&
    metres(fromYou.look.ring, walkLine.at(-1)) < 1 &&
    fromYou.look.behind > 0 &&
    !!fromYou.look.behindColour &&
    fromYou.look.behindColour !== '#c1bfff' &&
    fromYou.look.othersOn === 0 &&
    fromYou.othersOnAfter === 1,
  JSON.stringify(fromYou && { ...fromYou.look, othersOnAfter: fromYou.othersOnAfter }),
);
const walkAfter = fromYou?.walkAfter.line ?? [];
check(
  '  Vice Versa: the split turns, the way that was behind now ahead, the walk from the same start to its kerb',
  !!fromYou &&
    fromYou.turned.length > 0 &&
    offPaths(fromYou.pale[0][0], fromYou.turned) > 30 &&
    metres(walkAfter[0] ?? [0, 0], P0_AT) < 5 &&
    fromYou.turned.some((path) => onKerb(path, walkAfter.at(-1) ?? [0, 0])),
  JSON.stringify(
    fromYou && {
      behindFrom: fromYou.pale[0][0],
      offTurned: Math.round(offPaths(fromYou.pale[0][0], fromYou.turned)),
      turnedEnds: fromYou.turned.map((p) => p.at(-1)),
      walkAfter: [walkAfter[0], walkAfter.at(-1)],
    },
  ),
);
check(
  '  closed: the routes near again, the camera back on them, following',
  (await until(async () => (await centred(page, P0)) < 4, 8000)) &&
    (await mode()) === 'TrackedLocation' &&
    restsMid(await nearRest()),
  `${(await centred(page, P0)).toFixed(1)} px off, ${await mode()}`,
);
await mapIdle(page);

// A walk east at 2 m/s: one fix a second.
let p = P0;
for (let i = 1; i <= 4; i++) {
  p = east(P0, 2 * i);
  await ctx.setGeolocation({ ...p, accuracy: 10 });
  await page.waitForTimeout(1000);
}
check(
  "a walk with no compass read draws no beam: a beam is the phone's own heading",
  (await attr(page, 'data-heading')) === '' &&
    (await overlay(page).locator('[data-part="beam"]').count()) === 0,
  `heading ${await attr(page, 'data-heading')}`,
);
await until(async () => (await centred(page, p)) < 4);
check(
  '  and the camera follows',
  (await centred(page, p)) < 4,
  `${(await centred(page, p)).toFixed(1)} px off`,
);
// A longer step, 60 m: the dot glides with the camera, so it keeps its place on the screen.
await mapIdle(page);
await page.evaluate(() => {
  const dot = document.querySelector('[data-testid="locator-overlay"]');
  const placeOf = () => {
    const { x, y } = dot.getBoundingClientRect();
    return [x, y];
  };
  const [restX, restY] = placeOf();
  const seen = { offPx: 0, frames: 0 };
  const look = () => {
    const [x, y] = placeOf();
    seen.offPx = Math.max(seen.offPx, Math.hypot(x - restX, y - restY));
    seen.frames += 1;
    window.__dotLook = requestAnimationFrame(look);
  };
  window.__dotSeen = seen;
  look();
});
p = east(p, 60);
await ctx.setGeolocation({ ...p, accuracy: 10 });
await until(async () => (await centred(page, p)) < 4);
await mapIdle(page);
const dotSeen = await page.evaluate(() => {
  window.cancelAnimationFrame(window.__dotLook);
  return window.__dotSeen;
});
check(
  '  and the dot glides with it, never off its place on the screen',
  dotSeen.offPx < 5 && dotSeen.frames > 3,
  `${dotSeen.offPx.toFixed(1)} px off at most over ${dotSeen.frames} frames`,
);
await button.click();
// Tilted, it would be by the time the map is at rest.
await mapIdle(page);
check(
  'with no compass read yet, a tap stays TrackedLocation, flat',
  (await mode()) === 'TrackedLocation' && (await camera(page)).pitch < 0.5,
  `${await mode()}, pitch ${(await camera(page)).pitch.toFixed(1)}`,
);
// That tap had a reaction: a boing, or now and then a huff (the owner, 2026-10-01).
const dotFace = () => overlay(page).locator('.locator-dot').first().getAttribute('data-face');
check(
  '  and the dot reacts to it: a boing, or a huff',
  ['boing', 'huff'].includes(await dotFace()),
  `face ${await dotFace()}`,
);
// Three taps in a run: cross, scowling, for a few seconds; then over it.
// Taps as a thumb does, at its place: Playwright's click waits for the
// button to hold still, and its boing then stretches three over the 2 s.
const box = await button.boundingBox();
const t0 = Date.now();
for (let i = 0; i < 3; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
const tapsTook = Date.now() - t0;
check(
  'three quick taps on the button: the dot is cross',
  await until(async () => (await dotMood()) === 'angry', 1500),
  `mood ${await dotMood()}; 3 taps in ${tapsTook} ms`,
);
// Over it in 3 s; left to itself it may glare a moment longer, a 5 s turn of its mood swings.
check(
  '  and gets over it',
  await until(async () => (await dotMood()) !== 'angry', 9000),
  `mood ${await dotMood()}`,
);
// The dot itself takes a tap (the owner, 2026-10-01): the same reaction, and
// nothing else — the button's look and the camera stay as they were.
const beforePoke = { mode: await mode(), cam: await camera(page) };
// A real click at its centre; `force`, as it never holds still (it breathes, it may hop).
await overlay(page).locator('button.locator-dot').click({ force: true });
await until(async () => ['boing', 'huff'].includes(await dotFace()), 2000);
await mapIdle(page);
const afterPoke = await camera(page);
check(
  'a tap on the dot: a boing or a huff, the camera and the button as they were',
  ['boing', 'huff'].includes(await dotFace()) &&
    (await mode()) === beforePoke.mode &&
    Math.abs(afterPoke.zoom - beforePoke.cam.zoom) < 0.01 &&
    Math.abs(afterPoke.bearing - beforePoke.cam.bearing) < 0.5,
  `face ${await dotFace()}, ${beforePoke.mode} → ${await mode()}, zoom ${beforePoke.cam.zoom.toFixed(2)} → ${afterPoke.zoom.toFixed(2)}`,
);

// The commuter drags the map: it lets go. A tap comes back.
/**
 * Which point the page works from, as drawn (placeholder looks): at the middle (MiddleInSight), the
 * ghost with the commuter's dot's eyes looking about, one still shape, solid at rest and see-through
 * while the map moves, and whether a flight draws it elsewhere; and the commuter's dot alive or
 * dead (data-in-use, LocatorOnMap): solid, grey, its eyes an X each, still.
 */
const inUse = () =>
  page.evaluate(() => {
    const isShown = (el) => !!el?.checkVisibility({ visibilityProperty: true });
    const dot = document.querySelector('[data-testid="middle-in-sight-dot"]');
    const ghost = document.querySelector('[data-testid="middle-in-sight-ghost"]');
    const own = document.querySelector('[data-testid="locator-overlay"][data-in-use]');
    const body = own?.querySelector('.locator-dot .bg-brand-surface');
    const eye = own?.querySelector('.locator-eye');
    const colourOf = (css) => {
      const probe = document.createElement('span');
      probe.style.color = css;
      document.body.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    };
    const disabled = colourOf('var(--color-content-disabled)');
    const circle = own?.querySelector('[data-part="circle"]');
    const beam = own?.querySelector('[data-part="beam"]');
    return {
      ghost: isShown(ghost),
      ghostOpacity: ghost ? Number(getComputedStyle(ghost.querySelector('svg')).opacity) : null,
      ghostShapes: ghost ? ghost.querySelectorAll('svg path').length : 0,
      ghostShape: ghost?.querySelector('svg path')?.getAttribute('d') ?? null,
      isFlying: !!dot?.style.transform,
      ghostEyes: ghost?.querySelectorAll('.locator-eye').length ?? 0,
      ghostLook: ghost?.querySelector('.locator-eyes')
        ? getComputedStyle(ghost.querySelector('.locator-eyes')).animationName
        : null,
      own: own?.getAttribute('data-in-use') ?? null,
      ownOpacity: own ? Number(getComputedStyle(own).opacity) : null,
      isGrey: !!body && getComputedStyle(body).backgroundColor === disabled,
      // Its accuracy circle's edge (75% as its blue is) and its beam, when drawn: null when not.
      isCircleGrey: circle
        ? getComputedStyle(circle).borderTopColor ===
          colourOf('color-mix(in oklab, var(--color-content-disabled) 75%, transparent)')
        : null,
      isBeamGrey: beam ? getComputedStyle(beam).color === disabled : null,
      isCrossEyed: !!eye && getComputedStyle(eye, '::before').content !== 'none',
      isStill:
        !!own && getComputedStyle(own.querySelector('.locator-eyes')).animationName === 'none',
    };
  });
const dotBox = await overlay(page).locator('button.locator-dot').boundingBox();
const from = { x: dotBox.x + dotBox.width / 2, y: dotBox.y + dotBox.height / 2 };
await page.mouse.move(from.x, from.y);
await page.mouse.down();
/** Each frame for up to `ms`, till the ghost shows: whether a flight drew it then. */
const ghostFirstSeen = (ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const start = performance.now();
        const look = () => {
          const ghost = document.querySelector('[data-testid="middle-in-sight-dot"]');
          if (ghost?.checkVisibility()) return resolve({ isFlying: !!ghost.style.transform });
          if (performance.now() - start > ms) return resolve(null);
          requestAnimationFrame(look);
        };
        look();
      }),
    ms,
  );
const firstSeen = ghostFirstSeen(2000);
await page.mouse.move(from.x - 40, from.y - 50, { steps: 4 });
check(
  'the first pan off them: the ghost pops out of their dot, flying to the middle',
  (await firstSeen)?.isFlying === true,
  JSON.stringify(await firstSeen),
);
// Held mid-drag: the ghost see-through, one shape, its eyes looking about, the map not yet at rest.
const isGhost = (look) =>
  look.ghost &&
  look.ghostOpacity <= 0.55 &&
  look.ghostShapes === 1 &&
  look.ghostEyes === 2 &&
  look.ghostLook === 'locator-glance';
await until(async () => isGhost(await inUse()), 2000);
const midDrag = await inUse();
await page.mouse.move(from.x - 75, from.y - 100, { steps: 4 });
// Where the let-go lands, and whether the map hears it: MapLibre ends a mouse's pan on its own
// container's mouseup, and a run whose map never rests after this drag needs to say why.
await page.evaluate(() => {
  const name = (el) =>
    el instanceof Element
      ? `${el.tagName.toLowerCase()}${el.dataset.testid ? '#' + el.dataset.testid : ''}.${[...el.classList].slice(0, 2).join('.')}`
      : String(el);
  window.__letGo = {};
  document.addEventListener('mouseup', (e) => (window.__letGo.on = name(e.target)), {
    capture: true,
    once: true,
  });
  window.__map
    .getCanvasContainer()
    .addEventListener('mouseup', () => (window.__letGo.isHeard = true), { once: true });
});
await page.mouse.up();
/** The let-go, and what MapLibre is still doing after it. */
const letGo = () =>
  page.evaluate(() => {
    const m = window.__map;
    const handlers = Object.entries(m.handlers?._handlersById ?? {});
    return {
      ...window.__letGo,
      isMoving: m.isMoving(),
      active: handlers.filter(([, h]) => h.isActive?.()).map(([handler]) => handler),
    };
  });
await until(async () => (await mode()) === 'TrackOwnLocation', 3000);
check(
  '  mid-drag, the ghost see-through, one shape, with eyes that look about',
  isGhost(midDrag),
  JSON.stringify(midDrag),
);
// At rest, the routes near read: the ghost solid and still, the commuter's dot dead, not in use.
const isFromMiddle = (look) =>
  look.ghost &&
  look.ghostOpacity >= 0.99 &&
  look.ghostShape === midDrag.ghostShape &&
  !look.isFlying &&
  look.own === 'false' &&
  look.ownOpacity >= 0.99 &&
  look.isGrey &&
  look.isCrossEyed &&
  look.isStill;
await until(async () => isFromMiddle(await inUse()), 3000);
check(
  "  at rest, the ghost solid, its shape as it was on the move; and the commuter's own dot dead, grey with X eyes, the routes near no longer theirs",
  isFromMiddle(await inUse()),
  `${JSON.stringify(await inUse())}; let go: ${JSON.stringify(await letGo())}`,
);
// The drag starts on the commuter's dot, mid-screen: it pans all the same.
check(
  'dragging the map, from the dot itself, lets go: TrackOwnLocation',
  (await mode()) === 'TrackOwnLocation',
  `${await mode()}`,
);
const dragged = await camera(page);
p = north(p, 20);
await ctx.setGeolocation({ ...p, accuracy: 10 });
const overlayMoved = await until(() => overlayOn(page, p));
await mapIdle(page);
const after = await camera(page);
check(
  '  a new fix moves the overlay, not the camera',
  overlayMoved &&
    Math.abs(after.longitude - dragged.longitude) < 1e-7 &&
    Math.abs(after.latitude - dragged.latitude) < 1e-7 &&
    (await overlay(page).count()) === 1,
  `the overlay ${overlayMoved ? 'on the new fix' : 'not on the new fix'}`,
);
// Moved off them, the routes near are those within 400 m of the middle of the map in sight, above
// the routes near or the explore cards, read as the map comes to rest at any zoom: out at a city's
// view they still follow it. A 24 px ghost is drawn there, and no ring; taps go through it.
/** The middle of the map in sight, on the map's canvas: above what stands along its foot. */
const sightMiddle = () =>
  page.evaluate(() => {
    const map = window.__map.getContainer().getBoundingClientRect();
    const foot = document.querySelector(
      '[data-testid="near"]:not([hidden]), [data-testid="explore-cards"]',
    );
    const bottom = foot ? foot.getBoundingClientRect().top - map.top : map.height;
    return [map.width / 2, bottom / 2];
  });
/** The camera at `zoom` with `at` under the middle of the map in sight, left at rest. */
const lookAt = async (at, zoom) => {
  const middle = await sightMiddle();
  await page.evaluate(
    ([lng, lat, z, [x, y]]) => {
      const m = window.__map;
      m.jumpTo({ center: [lng, lat], zoom: z });
      // `at` is at the canvas's centre now: the map moved by what lies between it and the middle.
      const c = m.project([lng, lat]);
      m.jumpTo({ center: m.unproject([2 * c.x - x, 2 * c.y - y]) });
    },
    [at.longitude, at.latitude, zoom, middle],
  );
  await mapIdle(page);
};
const CITY_ZOOM = 11;
await lookAt(north(P0, 1000), CITY_ZOOM);
check(
  '  moved off them, out at the city: nothing within 400 m of the middle in sight, Ways to explore',
  await until(async () => (await nearShown()) === '1 0', 8000),
  await nearShown(),
);
await lookAt(P0, CITY_ZOOM);
const nearFrom = () => page.getByTestId('near-from').textContent();
check(
  '  their corner under the middle in sight, as far out: the routes near it, at the middle, a screen reader told so',
  (await until(async () => (await nearShown()) === '0 1', 8000)) &&
    (await until(async () => restsMid(await nearRest()))) &&
    (await nearFrom()) === 'Routes near the middle of the map',
  `${await nearShown()}, ${JSON.stringify(await nearRest())}, ${await nearFrom()}`,
);
const dotAtP0 = await middleDot(page, P0);
check(
  '  the ghost on the middle in sight, 24 across, no ring round it, taps going through it',
  isDotOn(dotAtP0),
  JSON.stringify(dotAtP0),
);
await page.evaluate(
  ([lng, lat, zoom]) => {
    window.__map.jumpTo({ center: [lng, lat], zoom });
  },
  [after.longitude, after.latitude, after.zoom],
);
await mapIdle(page);
// Google Maps' way (the owner's screenshots, 2026-10-01): the circle is the
// fix's metres, so zoomed out it shrinks under the dot and is gone.
await page.evaluate(() => {
  window.__map.jumpTo({ zoom: 12 });
});
await until(async () => (await attr(page, 'data-halo-px')) === '0', 3000);
check(
  '  zoomed out till the dot covers its circle, the circle is gone',
  (await attr(page, 'data-halo-px')) === '0' &&
    (await overlay(page).locator('[data-part="circle"]').count()) === 0,
  `${await attr(page, 'data-halo-px')} px`,
);
check(
  "  and the dot and beam are drawn smaller, as Google Maps' are",
  (await attr(page, 'data-scale')) === '0.54',
  `scale ${await attr(page, 'data-scale')}`,
);
// A fix indoors, 1 km out: the circle claims 80 m at most (the owner's call, 2026-10-01).
await page.evaluate(() => {
  window.__map.jumpTo({ zoom: 16 });
});
await ctx.setGeolocation({ ...p, accuracy: 1000 });
await until(async () => (await attr(page, 'data-accuracy-m')) === '1000');
await mapIdle(page);
const capMpp = await page.evaluate(
  ([lng, lat]) => {
    const east = 100 / (111319.49079 * Math.cos((lat * Math.PI) / 180));
    const a = window.__map.project([lng, lat]),
      b = window.__map.project([lng + east, lat]);
    return 100 / Math.hypot(b.x - a.x, b.y - a.y);
  },
  [p.longitude, p.latitude],
);
const capped = Number(await attr(page, 'data-halo-px'));
check(
  '  a fix 1 km out draws an 80 m circle, no more',
  (await attr(page, 'data-accuracy-m')) === '1000' && Math.abs(capped - 160 / capMpp) <= 3,
  `${capped} px for 160 m across`,
);
// The phone's compass, facing east-south-east.
await face(page, 120);
await until(async () => (await inUse()).isBeamGrey !== null, 3000);
check(
  '  still dead, its accuracy circle and the beam a heading draws are grey too',
  await until(async () => {
    const look = await inUse();
    return look.isCircleGrey === true && look.isBeamGrey === true;
  }, 3000),
  JSON.stringify(await inUse()),
);
/**
 * Each frame for up to `ms`, from before the tap till the ghost is gone: whether a flight drew it,
 * and whether the commuter's dot came alive while it was still out.
 */
const homing = (ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const start = performance.now();
        const seen = { isFlying: false, isAliveTooSoon: false, isGone: false };
        const look = () => {
          const ghost = document.querySelector('[data-testid="middle-in-sight-dot"]');
          const own = document.querySelector('[data-testid="locator-overlay"][data-in-use]');
          if (!ghost?.checkVisibility()) return resolve({ ...seen, isGone: true });
          seen.isFlying ||= !!ghost.style.transform;
          seen.isAliveTooSoon ||= own?.getAttribute('data-in-use') === 'true';
          if (performance.now() - start > ms) return resolve(seen);
          requestAnimationFrame(look);
        };
        look();
      }),
    ms,
  );
const home = homing(4000);
await button.click();
check(
  '  a tap: the ghost flies home into their dot, which comes alive only once it is gone',
  (await home).isFlying && !(await home).isAliveTooSoon && (await home).isGone,
  JSON.stringify(await home),
);
await until(async () => (await mode()) === 'TrackedLocation', 3000);
await mapIdle(page);
check(
  '  a tap comes back: TrackedLocation, on the fix',
  (await mode()) === 'TrackedLocation' && (await centred(page, p)) < 4,
  `${await mode()}, ${(await centred(page, p)).toFixed(1)} px off`,
);
const isFromCommuter = (look) =>
  !look.ghost &&
  look.own === 'true' &&
  !look.isGrey &&
  !look.isCircleGrey &&
  !look.isBeamGrey &&
  !look.isCrossEyed;
await until(async () => isFromCommuter(await inUse()), 3000);
check(
  '  their dot alive again, as drawn, and no ghost',
  isFromCommuter(await inUse()),
  JSON.stringify(await inUse()),
);
check(
  "  at the zoom it was at, under 2 km on the scale bar: the height is the commuter's",
  Math.abs((await camera(page)).zoom - 16) < 0.05,
  `zoom ${(await camera(page)).zoom.toFixed(2)}`,
);
check(
  '  its label offers the compass',
  (await button.getAttribute('aria-label')) === 'Turn the map the way I face',
);
// The eyes say which way the commuter faces, as the beam does, wherever the map is turned;
// the face keeps its own place for them.
await until(async () => (await eyesOnScreen(page))?.look === '120', 3000);
const eyesNorthUp = await eyesOnScreen(page);
check(
  "  the dot's eyes look the way the phone faces, the beam's way: east-south-east on a north-up map, in the face's own place for them",
  eyesNorthUp?.look === '120' &&
    eyesNorthUp.animation === 'none' &&
    eyesNorthUp.deg !== null &&
    apart(eyesNorthUp.deg, 120) < 8 &&
    eyesNorthUp.faceKept,
  JSON.stringify(eyesNorthUp),
);

await button.click();
await until(async () => (await mode()) === 'TracksTheMapBasedOnCompassFacing', 3000);
await mapIdle(page);
cam = await camera(page);
const compassZoom = await zoomFor(page, 200);
check(
  "the next tap turns the camera the way the phone faces, 200 m on the scale bar, at the view's tilt: flat in 2D",
  (await mode()) === 'TracksTheMapBasedOnCompassFacing' &&
    Math.abs(cam.zoom - compassZoom) < 0.05 &&
    cam.pitch < 0.5 &&
    apart(cam.bearing, 120) < 1,
  `${await mode()}, zoom ${cam.zoom.toFixed(2)} for ${compassZoom.toFixed(2)}, pitch ${cam.pitch.toFixed(1)}, bearing ${cam.bearing.toFixed(1)}`,
);
check(
  '  still on the fix',
  (await centred(page, p)) < 4,
  `${(await centred(page, p)).toFixed(1)} px off`,
);
check(
  "  the overlay's heading is the compass's",
  apart(Number(await attr(page, 'data-heading')), 120) < 1,
  `${await attr(page, 'data-heading')}`,
);
const eyesCompass = await eyesOnScreen(page);
check(
  '  and with the map turned the way the phone faces, its eyes look up the screen, the face kept',
  eyesCompass?.look === '120' &&
    eyesCompass.deg !== null &&
    apart(eyesCompass.deg, 0) < 8 &&
    eyesCompass.faceKept,
  JSON.stringify(eyesCompass),
);
await face(page, 200);
await until(async () => apart((await camera(page)).bearing, 200) < 1, 3000);
check(
  '  and the camera turns with the phone',
  apart((await camera(page)).bearing, 200) < 1,
  `bearing ${(await camera(page)).bearing.toFixed(1)}`,
);
await face(page, 201);
// Turned, it would be by the time the map is at rest.
await mapIdle(page);
check(
  '  a shiver under 3° leaves it be',
  apart((await camera(page)).bearing, 200) < 0.5,
  `bearing ${(await camera(page)).bearing.toFixed(1)}`,
);

await button.click();
await until(async () => (await mode()) === 'TrackedLocation', 3000);
await mapIdle(page);
cam = await camera(page);
check(
  'the next tap puts north up again: TrackedLocation at the zoom it had, flat',
  (await mode()) === 'TrackedLocation' &&
    Math.abs(cam.zoom - 16) < 0.05 &&
    cam.pitch < 0.5 &&
    Math.abs(cam.bearing) < 0.5,
  `${await mode()}, zoom ${cam.zoom.toFixed(2)}, pitch ${cam.pitch.toFixed(1)}, bearing ${cam.bearing.toFixed(1)}`,
);
check(
  '  its arrow turned the way the phone faces',
  /rotate:\s*200deg/.test((await button.locator('svg').first().getAttribute('style')) ?? ''),
  `${await button.locator('svg').first().getAttribute('style')}`,
);
await button.click();
await until(async () => (await mode()) === 'TracksTheMapBasedOnCompassFacing', 3000);
await mapIdle(page);
check(
  '  and the next turns it again',
  (await mode()) === 'TracksTheMapBasedOnCompassFacing' && (await camera(page)).pitch < 0.5,
  `${await mode()}`,
);

// After the pan and the tap back, a route near opened from them, the camera still following: its
// camera on the walk lets the locator go, yet the routes near stay theirs, so as its cards close
// and the camera comes back no ghost shows or flies, and their dot is never dead. Watched each
// frame, past the ghost's flight.
await page.evaluate(() => {
  const seen = { isGhost: false, isDead: false };
  window.__outSeen = seen;
  const look = () => {
    if (window.__outSeen !== seen) return;
    const ghost = document.querySelector('[data-testid="middle-in-sight-dot"]');
    const own = document.querySelector('[data-testid="locator-overlay"][data-in-use]');
    seen.isGhost ||= !!ghost?.checkVisibility();
    seen.isDead ||= own?.getAttribute('data-in-use') === 'false';
    requestAnimationFrame(look);
  };
  look();
});
await page.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]').first().click();
const isTripOpen = await until(async () => (await tripUp.count()) > 0, 3000);
await cardsSettled(page).catch(() => {});
await mapIdle(page);
const tripMode = await mode();
await closeCards();
const isFollowing = async () =>
  ['TrackedLocation', 'TracksTheMapBasedOnCompassFacing'].includes(await mode());
await until(isFollowing, 5000);
await mapIdle(page);
await page.waitForTimeout(1000);
const outSeen = await page.evaluate(() => {
  const seen = window.__outSeen;
  window.__outSeen = null;
  return seen;
});
check(
  '  a route near opened from them after that, then closed: no ghost at any frame, their dot never dead',
  isTripOpen &&
    tripMode === 'TrackOwnLocation' &&
    (await isFollowing()) &&
    !outSeen.isGhost &&
    !outSeen.isDead,
  JSON.stringify({ isTripOpen, tripMode, now: await mode(), ...outSeen }),
);

// The app moves the camera for the commuter (a hintuan picked, an end tapped:
// features/routes/map/map-view.tsx APP_MOVE). That lets go too, or the next fix undoes it.
const away = north(p, 400);
await page.evaluate((c) => {
  window.__map.easeTo({ center: [c.longitude, c.latitude], duration: 0 }, { appMove: true });
}, away);
await until(async () => (await mode()) === 'TrackOwnLocation', 3000);
check(
  'an app camera move lets go: TrackOwnLocation',
  (await mode()) === 'TrackOwnLocation',
  `${await mode()}`,
);
const moved = await camera(page);
p = north(p, 20);
await ctx.setGeolocation({ ...p, accuracy: 10 });
// Off the screen here, but drawn where the map puts it all the same.
const overlayFollowed = await until(() => overlayOn(page, p));
await mapIdle(page);
const kept = await camera(page);
check(
  '  and the next fix leaves the camera where the app put it',
  overlayFollowed && Math.abs(kept.latitude - moved.latitude) < 1e-7,
  `the overlay ${overlayFollowed ? 'on the new fix' : 'not on the new fix'}; ${((kept.latitude - moved.latitude) / M_LAT).toFixed(1)} m moved`,
);

// A route tapped: the dot gazes at it — its eyes turn the way to it for three
// seconds, then wander again (dot-gaze.ts; the owner's ask, 2026-10-01).
const onLine = await page.evaluate(async () => {
  const m = window.__map;
  const data = await m.getSource('saved-routes')?.getData();
  const f = data?.features.find(
    (x) => x.geometry?.type === 'LineString' && x.geometry.coordinates.length > 1,
  );
  if (!f) return null;
  const [a, b] = f.geometry.coordinates;
  const at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  m.jumpTo({ center: at, zoom: 16 });
  return at;
});
if (!onLine) {
  check('a route tapped: the dot gazes at it', false, 'no route line on the map');
} else {
  await mapIdle(page);
  const [tx, ty] = await page.evaluate((c) => Object.values(window.__map.project(c)), onLine);
  // Read in the page, not over round trips that the tap's busiest seconds
  // could stretch past the gaze: its heading, and the eyes once their turn
  // has ended (a face whose eyes held still turns them over a quarter second).
  await page.evaluate(() => {
    window.__gazed = null;
    const host = document.querySelector('[data-testid="locator-overlay"]');
    const seen = () => {
      const dot = host?.querySelector('.locator-dot[data-gaze]');
      if (!dot || window.__gazed !== null) return;
      window.__gazed = false;
      const look = dot.querySelector('.locator-look');
      const eyes = dot.querySelector('.locator-eyes');
      const read = () => {
        if (window.__gazed) return;
        window.__gazed = {
          deg: Number(dot.dataset.gaze),
          animation: getComputedStyle(eyes).animationName,
          translate: getComputedStyle(look).translate,
        };
      };
      // Once the eyes' own turn has ended, read off the turn itself (the
      // transition the gaze starts) rather than off a timer: on a busy
      // runner the tap's work held the page past a 400 ms timer, which
      // then read the eyes before they had begun to turn (PR #127's CI,
      // 2026-10-03). A turn replaced by another is waited out again; no
      // turn at all is read at once — eyes that never move fail as before.
      const settle = () => {
        const turns = look.getAnimations().filter((a) => a.transitionProperty === 'translate');
        if (!turns.length) return read();
        Promise.all(turns.map((a) => a.finished)).then(read, settle);
      };
      settle();
    };
    new MutationObserver(seen).observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-gaze'],
    });
  });
  await page.mouse.click(tx, ty);
  const dot = overlay(page).locator('.locator-dot').first();
  const gazed = await until(async () => !!(await page.evaluate(() => window.__gazed)), 5000);
  const { deg, ...eyes } = (await page.evaluate(() => window.__gazed)) || {
    deg: NaN,
    animation: '',
    translate: '',
  };
  const [ex, ey] = String(eyes.translate)
    .split(' ')
    .map((v) => parseFloat(v));
  // Its eyes the way it gazes, 3.5 px out, the dot lying north up: x east, y south.
  const want = [3.5 * Math.sin((deg * Math.PI) / 180), -3.5 * Math.cos((deg * Math.PI) / 180)];
  check(
    'a route tapped: the dot gazes at it, its eyes still and turned that way',
    gazed && eyes.animation === 'none' && Math.hypot(ex - want[0], (ey || 0) - want[1]) < 0.2,
    `gaze ${deg}°; eyes ${JSON.stringify(eyes)}`,
  );
  const heading = await attr(page, 'data-heading');
  check(
    '  and after three seconds they look the way the phone faces again',
    (await until(async () => (await dot.getAttribute('data-gaze')) === null, 4500)) &&
      heading !== '' &&
      (await dot.getAttribute('data-look')) === heading,
    `gaze ${await dot.getAttribute('data-gaze')}, look ${await dot.getAttribute('data-look')}, heading ${heading}`,
  );

  // The card that tap opened set to another height while the camera follows
  // the commuter: the sheet's height moves no route overview, and the camera
  // following the commuter keeps them clear of the sheet at its new height,
  // at the zoom it followed at.
  // A list where routes share the road, or a trip's card: either has a handle. The list's draws
  // nothing, kept for the keyboard alone, so the height is set as a keyboard sets it.
  const handle = page.locator('button[data-testid="dock-handle"]').first();
  if (!(await handle.count())) {
    check(
      'a card set to another height while the camera follows: it stays on the commuter',
      false,
      'no card open after the route tap',
    );
  } else {
    await button.click();
    await until(async () => (await mode()) === 'TrackedLocation', 3000);
    await mapIdle(page);
    const following = await camera(page);
    const was = await onScreen(page, p);
    await handle.focus();
    await page.keyboard.press('Enter');
    // The sheet at its new height, and the camera after it.
    await cardsSettled(page);
    await until(async () => (await centred(page, p)) < 4, 3000);
    const now = await camera(page);
    const is = await onScreen(page, p);
    check(
      'a card set to another height while the camera follows: the commuter in the middle above it, at its zoom',
      Math.abs(now.zoom - following.zoom) < 0.05 && (await centred(page, p)) < 4,
      `zoom ${following.zoom.toFixed(2)} → ${now.zoom.toFixed(2)}, the commuter at ${is.x.toFixed(0)},${is.y.toFixed(0)} (was ${was.x.toFixed(0)},${was.y.toFixed(0)})`,
    );
  }
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await page.close();
await ctx.close();
if (VIDEO) {
  const made = readdirSync(VIDEO)
    .filter((f) => f.endsWith('.webm'))
    .map((f) => join(VIDEO, f));
  if (made.length) renameSync(made[made.length - 1], join(VIDEO, 'where-am-i.webm'));
}

// ---------------------------------------------------------- a refusing browser
const ctx2 = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page2 = await ctx2.newPage();
await stubTiles(page2);
await open(page2);
const where2 = page2.locator('[data-testid="where"]');
await where2.click();
const toast2 = page2.locator('[data-testid="toast"]');
const toastSays = async (page, title) => {
  const toast = page.locator('[data-testid="toast"]');
  return (await toast.count()) === 1 && (await toast.innerText()).includes(title);
};
check(
  'a browser that refuses: one problem toast says so, and no overlay',
  (await until(() => toastSays(page2, 'Location is off for this site'), 8000)) &&
    (await overlay(page2).count()) === 0,
  (await toast2.count()) ? await toast2.innerText() : 'no toast',
);
check(
  '  the button stays LocationOff, to try after the setting changes',
  (await where2.getAttribute('data-state')) === 'denied' &&
    (await where2.getAttribute('data-mode')) === 'LocationOff',
);
// Tapped twice more, refused each time: the same toast, refreshed, never a second.
await where2.click();
await until(async () => (await where2.getAttribute('data-state')) === 'denied', 3000);
await where2.click();
await until(async () => (await where2.getAttribute('data-state')) === 'denied', 3000);
await page2.waitForTimeout(600);
check(
  '  tapped again twice: still exactly one toast',
  (await toast2.count()) === 1,
  `${await toast2.count()} toast(s)`,
);
await toast2.getByRole('button', { name: 'Close' }).click();
check(
  '  ✕ closes it',
  await until(async () => (await toast2.count()) === 0, 3000),
  `${await toast2.count()} toast(s)`,
);
await where2.click();
check(
  '  a tap still refused says it again',
  await until(() => toastSays(page2, 'Location is off for this site'), 5000),
  `${await toast2.count()} toast(s)`,
);
// A trip's card raised to full height under that toast: the toast stays at the top. The trip
// opened from a route line in sight; a list where
// routes share the road takes a tap to raise it at Low, and one more to pick.
{
  const at = await page2.evaluate(() => {
    const m = window.__map;
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    for (const f of m.queryRenderedFeatures({ layers: ['saved-routes-hit'] })) {
      if (f.geometry.type !== 'LineString') continue;
      for (const c of f.geometry.coordinates) {
        const p = m.project(c);
        if (p.x > w * 0.15 && p.x < w * 0.85 && p.y > h * 0.3 && p.y < h * 0.6) return [p.x, p.y];
      }
    }
    return null;
  });
  const card = page2.locator('[data-testid="card"]:not([hidden])').first();
  const trip = page2.locator('[data-testid="trip"]');
  if (at) {
    await page2.touchscreen.tap(at[0], at[1]);
    const row = page2.locator(
      '[data-testid="chooser"] [data-testid="chooser-item"][data-direction]',
    );
    await until(async () => (await trip.count()) > 0 || (await row.count()) > 0, 8000);
    for (let i = 0; i < 2 && !(await trip.count()) && (await row.count()); i++) {
      await row.first().tap();
      await until(async () => (await trip.count()) > 0, 2000);
    }
    for (
      let i = 0;
      i < 4 && (await trip.count()) && (await card.getAttribute('data-snap')) !== 'full';
      i++
    ) {
      await card.getByTestId('dock-handle').focus();
      await page2.keyboard.press('Enter');
      await cardsSettled(page2);
    }
  }
  // The trip's own first control below the handle, ⇅ on the ends card where it has one, is what the
  // toast must stay clear of, and the back button over the sheet. At full height the trip stops 84
  // down, under that button, so the toast sits 12 under the ⇅.
  const way = card.locator('button:not([data-testid="dock-handle"])').first();
  const placed = (await trip.count())
    ? {
        snap: await card.getAttribute('data-snap'),
        wayTop: await way.evaluate((e) => e.getBoundingClientRect().top),
        wayBottom: await way.evaluate((e) => e.getBoundingClientRect().bottom),
        toastTop: await toast2.evaluate((e) => e.getBoundingClientRect().top),
        toastBottom: await toast2.evaluate((e) => e.getBoundingClientRect().bottom),
      }
    : null;
  check(
    "  over a trip's card at full height it sits 12 under the trip's first control, clear of it",
    placed?.snap === 'full' && Math.abs(placed.toastTop - placed.wayBottom - 12) <= 1,
    placed ? JSON.stringify(placed) : 'no trip opened from a route line',
  );
}
// The toast's places under a full card (toast-under-full.ts), read from the page's own styles.
// Tailwind wraps a group's selector in a forgiving :is(), so an invalid one (a :has() inside the
// group's :has()) is not dropped but emptied to `:has(:is())`, which matches nothing: a rule kept
// whole still names `[data-snap="full"]` as parsed. The place card's rule is checked so because
// builds keep hotspot taps off, and no test can open a place's card to see the toast moved.
{
  const toastTops = await page2.evaluate(() => {
    const found = [];
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules) walk(rule.cssRules);
        const value = rule.style?.getPropertyValue('--toast-top');
        if (value && rule.selectorText?.includes('[data-snap="full"]')) found.push(value);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  });
  check(
    "  the toast's place under a full place card is a rule the browser keeps",
    toastTops.some((value) => value.includes('23.5')),
    JSON.stringify(toastTops),
  );
  check(
    "  the toast's place under a full trip is a rule the browser keeps",
    toastTops.some((value) => value.includes('56.125')),
    JSON.stringify(toastTops),
  );
}
await ctx2.close();

// ---------------------------------------------------------- no fix, ever
// A GPS that only times out: navigator.geolocation stood in for (Playwright
// cannot make the real one time out), its watch answering TIMEOUT every
// second and never a position. A note, and the watch kept: a second tap
// starts no second one.
const ctx3 = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page3 = await ctx3.newPage();
await page3.addInitScript(() => {
  let n = 0;
  const timers = new Map();
  const geo = {
    watchPosition: (_ok, fail) => {
      const id = ++n;
      timers.set(
        id,
        setInterval(
          () =>
            fail({
              code: 3,
              message: 'Timeout expired',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
            }),
          1000,
        ),
      );
      window.__watches = timers.size;
      window.__started = n;
      return id;
    },
    clearWatch: (id) => {
      clearInterval(timers.get(id));
      timers.delete(id);
      window.__watches = timers.size;
    },
    getCurrentPosition: () => {},
  };
  Object.defineProperty(navigator, 'geolocation', { get: () => geo });
});
await stubTiles(page3);
await open(page3);
const where3 = page3.locator('[data-testid="where"]');
await where3.click();
const toast3 = page3.locator('[data-testid="toast"]');
check(
  'a GPS that only times out: a toast says no fix yet, still asking, LocationOff',
  (await until(() => toastSays(page3, 'No fix yet'), 8000)) &&
    (await where3.getAttribute('data-state')) === 'asking' &&
    (await where3.getAttribute('data-mode')) === 'LocationOff',
  `${await where3.getAttribute('data-state')}; ${(await toast3.count()) ? await toast3.innerText() : 'no toast'}`,
);
await where3.click();
// A second watch, it would have started in the tap's own frame.
await mapIdle(page3);
check(
  '  a second tap starts no second watch',
  (await page3.evaluate(() => window.__watches)) === 1,
  `${await page3.evaluate(() => window.__watches)} watch(es)`,
);
// Quiet past QUIET_MS (locator-rules.ts, use-locator.ts): the phone's location off, say. A tap
// asks again, a new watch in its place, for Android's "turn on location"
// answers only a new request (the owner, 2026-10-13).
await page3.waitForTimeout(10_500);
await where3.click();
await until(async () => (await page3.evaluate(() => window.__started)) === 2, 3000);
const watches3 = await page3.evaluate(() => [window.__started, window.__watches]);
check(
  "  a tap after 10 s with no fix asks again: a new watch in the old one's place",
  watches3[0] === 2 && watches3[1] === 1,
  `${watches3[0]} started, ${watches3[1]} running`,
);
await ctx3.close();

// ---------------------------------------------------------- permission taken back
// A fix, then the permission revoked: the watch answers PERMISSION_DENIED.
// The overlay goes with the fix; kept, it stood where the commuter was, and
// the next tap eased the camera there (review of 2026-10-03, finding 9).
const ctx5 = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page5 = await ctx5.newPage();
await page5.addInitScript(
  ([lng, lat]) => {
    const watchers = new Map();
    let n = 0;
    const geo = {
      watchPosition: (ok, fail) => {
        const id = ++n;
        watchers.set(id, fail);
        setTimeout(
          () =>
            ok({
              coords: { longitude: lng, latitude: lat, accuracy: 20, speed: null, heading: null },
              timestamp: Date.now(),
            }),
          100,
        );
        return id;
      },
      clearWatch: (id) => watchers.delete(id),
      getCurrentPosition: () => {},
    };
    window.__revoke = () => {
      for (const fail of watchers.values())
        fail({
          code: 1,
          message: 'User denied Geolocation',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
    };
    Object.defineProperty(navigator, 'geolocation', { get: () => geo });
  },
  [P0.longitude, P0.latitude],
);
await stubTiles(page5);
await open(page5);
const where5 = page5.locator('[data-testid="where"]');
await where5.click();
check(
  'permission taken back after a fix: first the overlay',
  await until(async () => (await overlay(page5).count()) === 1, 8000),
);
await page5.evaluate(() => window.__revoke());
check(
  '  then no overlay, and the button LocationOff',
  (await until(async () => (await overlay(page5).count()) === 0, 4000)) &&
    (await where5.getAttribute('data-state')) === 'denied',
  `${await overlay(page5).count()} overlay(s), ${await where5.getAttribute('data-state')}`,
);
await ctx5.close();

// ---------------------------------------------------------- a mouse: no compass
const ctx4 = await b.newContext({
  viewport: { width: 1280, height: 800 },
  geolocation: { ...P0, accuracy: 20 },
});
const page4 = await ctx4.newPage();
await stubTiles(page4);
await open(page4, { allowAfter: true });
const where4 = page4.locator('[data-testid="where"]');
const corner = await page4.evaluate(() => {
  const b = document.querySelector('[data-testid="where"]').getBoundingClientRect();
  const m = window.__map.getContainer().getBoundingClientRect();
  return { below: m.bottom - b.bottom, right: m.right - b.right };
});
check(
  'with a mouse: bottom right, 16 up and 16 in (4886:47571)',
  Math.abs(corner.below - 16) <= 1 && Math.abs(corner.right - 16) <= 1,
  JSON.stringify(corner),
);
// Over it, one even stack, 12 apart: the map's own filter, and the map-style pill over that.
await page4.locator('[data-testid="map-filter"]').waitFor({ timeout: 10000 });
const stack = await page4.evaluate(() => {
  const box = (selector) => document.querySelector(selector).getBoundingClientRect();
  const [pill, filter, where] = ['map-view-pill', 'map-filter', 'where'].map((id) =>
    box(`[data-testid="${id}"]`),
  );
  return { pillToFilter: filter.top - pill.bottom, filterToWhere: where.top - filter.bottom };
});
check(
  '  with the map filter over it, and the map-style pill over that: one stack, 12 apart',
  Math.abs(stack.pillToFilter - 12) <= 1 && Math.abs(stack.filterToWhere - 12) <= 1,
  JSON.stringify(stack),
);
// Under a real mouse, Locate and the map-style button take the filter's own hover.
const shadowOf = (testId) =>
  page4.evaluate((id) => {
    const button = document.querySelector(`[data-testid="${id}"]`);
    const layer = [...button.querySelectorAll(':scope > span')].find((span) =>
      span.className.includes('inset-0'),
    );
    return getComputedStyle(layer ?? button).boxShadow;
  }, testId);
const hovered = {};
for (const id of ['map-filter', 'where', 'basemap']) {
  const rest = await shadowOf(id);
  await page4.hover(`[data-testid="${id}"]`);
  await page4.waitForTimeout(300);
  hovered[id] = { rest, hover: await shadowOf(id) };
}
await page4.mouse.move(5, 5);
check(
  "  a mouse over Locate and the map-style button: the filter's own hover, gone at rest",
  ['where', 'basemap'].every(
    (id) =>
      hovered[id].hover !== hovered[id].rest &&
      hovered[id].hover === hovered['map-filter'].hover &&
      hovered[id].rest === hovered['map-filter'].rest,
  ),
  JSON.stringify(hovered),
);
await where4.click();
await until(async () => (await where4.getAttribute('data-mode')) === 'TrackedLocation', 8000);
await mapIdle(page4);
check(
  '  a tap comes to the commuter: TrackedLocation',
  (await where4.getAttribute('data-mode')) === 'TrackedLocation',
);
// Followed beside the routes near's panel, the commuter is at the whole map's middle, under the
// ghost's point (MiddleInSight's box), not to the panel's right: a nudge keeps the routes near.
const underGhost4 = await page4.evaluate(
  ([lng, lat]) => {
    const m = window.__map;
    const at = m.project([lng, lat]);
    const map = m.getContainer().getBoundingClientRect();
    const box = document.querySelector('[data-testid="middle-in-sight"]').getBoundingClientRect();
    const near = document.querySelector('[data-testid="nearby-routes"]');
    return {
      off: [
        map.left + at.x - (box.left + box.width / 2),
        map.top + at.y - (box.top + box.height / 2),
      ],
      isNearUp: !!near?.checkVisibility(),
    };
  },
  [P0.longitude, P0.latitude],
);
check(
  "  on a wide screen, the commuter under the ghost's point, the routes near up",
  Math.hypot(...underGhost4.off) <= 3 && underGhost4.isNearUp,
  JSON.stringify(underGhost4),
);
check(
  '  its label says so, no compass offered',
  (await where4.getAttribute('aria-label')) === 'Show where I am',
);
const eyesNoCompass = await eyesOnScreen(page4);
check(
  "  with no heading, no beam: the dot's eyes wander",
  eyesWander(eyesNoCompass),
  JSON.stringify(eyesNoCompass),
);
// A route tapped with no compass: the gaze, then the wandering again, not a heading.
const onLine4 = await page4.evaluate(async () => {
  const m = window.__map;
  const data = await m.getSource('saved-routes')?.getData();
  const f = data?.features.find(
    (x) => x.geometry?.type === 'LineString' && x.geometry.coordinates.length > 1,
  );
  if (!f) return null;
  const [a, b] = f.geometry.coordinates;
  const at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  m.jumpTo({ center: at, zoom: 16 });
  return at;
});
if (!onLine4) {
  check('  a route tapped with no compass: a gaze, then wandering', false, 'no route line');
} else {
  await mapIdle(page4);
  const [tx4, ty4] = await page4.evaluate((c) => Object.values(window.__map.project(c)), onLine4);
  await page4.mouse.click(tx4, ty4);
  const dot4 = overlay(page4).locator('.locator-dot').first();
  const gazed4 = await until(async () => (await dot4.getAttribute('data-gaze')) !== null, 5000);
  const back4 =
    gazed4 && (await until(async () => (await dot4.getAttribute('data-gaze')) === null, 4500));
  const after4 = await eyesOnScreen(page4);
  check(
    '  a route tapped with no compass: the dot gazes at it, and after three seconds its eyes wander again',
    gazed4 && back4 && eyesWander(after4),
    JSON.stringify({ gazed4, back4, after4 }),
  );
}
await where4.click();
// Tilted, it would be by the time the map is at rest.
await mapIdle(page4);
const flat = await page4.evaluate(() => window.__map.getPitch());
check(
  '  the next tap stays TrackedLocation, flat: no compass to turn by',
  (await where4.getAttribute('data-mode')) === 'TrackedLocation' && flat < 0.5,
  `${await where4.getAttribute('data-mode')}, pitch ${flat.toFixed(1)}`,
);
// Moved, on a wide screen: the routes near are those within 400 m of the screen's middle, not of the
// middle of the map beside the 384-wide panel on the left. Turned east up, the screen's middle is
// 192 px left of that, so north; at 1 km for 192 px, where nothing is near.
const cardUp4 = page4.locator(
  '[data-testid="card"]:not([hidden]), [data-testid="chooser"]:not([hidden])',
);
for (let i = 0; i < 3 && (await cardUp4.count()) > 0; i++) {
  await page4.keyboard.press('Escape');
  await page4.waitForTimeout(400);
}
await page4.mouse.move(900, 300);
await page4.mouse.down();
await page4.mouse.move(820, 260, { steps: 8 });
await page4.mouse.up();
await until(async () => (await where4.getAttribute('data-mode')) === 'TrackOwnLocation', 3000);
const shown4 = async () =>
  [
    await page4.getByRole('heading', { name: 'Ways to explore our app' }).count(),
    await page4.getByTestId('nearby-routes').count(),
  ].join(' ');
/** `at` under the middle of the map right of the panel, or the screen's, turned east up, 1 km to 192 px. */
const under = async (at, { isBesidePanel }) => {
  await page4.evaluate(
    ([lng, lat, isBeside]) => {
      const m = window.__map;
      const { clientWidth: w, clientHeight: h } = m.getContainer();
      const metresPerPx = 1000 / 192;
      const zoom = Math.log2(
        (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * metresPerPx),
      );
      m.jumpTo({ center: [lng, lat], zoom, bearing: 90, pitch: 0 });
      const [x, y] = [isBeside ? 384 + (w - 384) / 2 : w / 2, h / 2];
      // `at` is at the canvas's centre now: the map moved by what lies between it and the middle.
      const c = m.project([lng, lat]);
      m.jumpTo({ center: m.unproject([2 * c.x - x, 2 * c.y - y]) });
    },
    [at.longitude, at.latitude, isBesidePanel],
  );
  await mapIdle(page4);
};
await under(P0, { isBesidePanel: true });
check(
  '  moved, on a wide screen: their corner under the middle beside the panel, the screen centred 1 km north: nothing near, Ways to explore',
  await until(async () => (await shown4()) === '1 0', 8000),
  await shown4(),
);
await under(P0, { isBesidePanel: false });
check(
  "  their corner under the screen's middle: the routes near it",
  await until(async () => (await shown4()) === '0 1', 8000),
  await shown4(),
);
const middleDot4 = await middleDot(page4, P0);
// The whole map's middle: the screen's across; down, the map's, above the tab bar under it.
const mapMiddle4 = await page4.evaluate(() => {
  const r = document.querySelector('[data-testid="middle-in-sight-dot"]').getBoundingClientRect();
  const map = window.__map.getContainer().getBoundingClientRect();
  return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - (map.top + map.height / 2)];
});
check(
  "  the ghost on that middle, the screen's across, no ring",
  isDotOn(middleDot4) && Math.hypot(...mapMiddle4) <= 2,
  `${JSON.stringify(middleDot4)}; ${mapMiddle4.map((d) => d.toFixed(1)).join(', ')} px off`,
);
// A route near opened there, on the wide screen and from the middle, not the commuter: the walk
// from that middle to where the route is boarded, settled along the streets or straight and
// lighter, and the line behind there in the pale, meeting the walk.
/** The walk, whether it is drawn lighter, and the pale, off the map's own sources. */
const fromYou4 = () =>
  page4.evaluate(async () => {
    const m = window.__map;
    const paths = async (id) =>
      ((await m.getSource(id)?.getData())?.features ?? []).flatMap((f) =>
        f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates],
      );
    const opacity = m.getLayer('walk-to-board-line')
      ? m.getPaintProperty('walk-to-board-line', 'line-opacity')
      : null;
    return {
      walk: (await paths('walk-to-board'))[0] ?? [],
      isLighter: typeof opacity === 'number' && opacity < 1,
      pale: await paths('ride-rest'),
    };
  });
/** The walk looked for along the streets: more than its two ends, or the lighter straight line. */
const isWalkSettled = (seen) => seen.walk.length > 2 || (seen.walk.length === 2 && seen.isLighter);
let opened4 = null;
for (let i = 0; i < 6 && opened4 === null; i++) {
  const row = page4.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]').nth(i);
  if (!(await row.count())) break;
  await row.click();
  if (!(await until(async () => (await cardUp4.count()) > 0, 3000))) break;
  await until(async () => isWalkSettled(await fromYou4()), 8000);
  const seen = await fromYou4();
  // A loop has no way behind: the next route near.
  if (seen.pale.length > 0 || i === 5) opened4 = seen;
  for (let k = 0; k < 3 && opened4 === null && (await cardUp4.count()) > 0; k++) {
    await page4.keyboard.press('Escape');
    await page4.waitForTimeout(400);
  }
}
const P0_AT4 = [P0.longitude, P0.latitude];
check(
  '  a route near opened there: a walk from that middle, along the streets or straight and lighter',
  !!opened4 &&
    opened4.walk.length >= 2 &&
    metres(opened4.walk[0], P0_AT4) < 15 &&
    isWalkSettled(opened4) &&
    opened4.walk.length > 2 !== opened4.isLighter,
  JSON.stringify(
    opened4 && {
      from: opened4.walk[0],
      points: opened4.walk.length,
      isLighter: opened4.isLighter,
    },
  ),
);
check(
  '  its line split where it is boarded: the pale behind, the walk at its kerb on the right',
  !!opened4 && opened4.pale.some((path) => onKerb(path, opened4.walk.at(-1))),
  JSON.stringify(
    opened4 && { walkEnd: opened4.walk.at(-1), paleEnds: opened4.pale.map((p) => p.at(-1)) },
  ),
);
await ctx4.close();

// ---------------------------------------------------------- the view: 2D, then 3D, kept
// A first visit is 2D; the button offers the other view, tilts the camera to VIEW_PITCH['3d'] and
// the device keeps the choice across a reload (view-mode.ts; the owner, 4885:44801).
const ctx6 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const page6 = await ctx6.newPage();
await stubTiles(page6);
await open(page6);
const view = page6.locator('[data-testid="map-view-pill"] button[aria-label^="Switch to"]');
const pitchOf = () => page6.evaluate(() => window.__map.getPitch());
const stored = () => page6.evaluate(() => localStorage.getItem('para.view-mode.v1'));
const want3d = await page6.evaluate(
  async () => (await import('/src/features/routes/map/view-mode.ts')).VIEW_PITCH['3d'],
);
check(
  'a first visit opens flat, the button offering 3D',
  (await pitchOf()) < 0.5 && (await view.getAttribute('aria-label')) === 'Switch to 3D view',
  `pitch ${(await pitchOf()).toFixed(1)}; ${await view.getAttribute('aria-label')}`,
);
await view.click();
const tilted = await until(async () => Math.abs((await pitchOf()) - want3d) < 0.5, 5000);
check(
  `  a tap tilts it to 3D (${want3d}°), kept on the device, the button offering 2D`,
  tilted &&
    (await stored()) === '3d' &&
    (await view.getAttribute('aria-label')) === 'Switch to 2D view',
  `pitch ${(await pitchOf()).toFixed(1)}; stored ${await stored()}; ${await view.getAttribute('aria-label')}`,
);
await open(page6); // The page again, on the same device.
check(
  '  after a reload it opens in 3D still',
  Math.abs((await pitchOf()) - want3d) < 0.5 &&
    (await view.getAttribute('aria-label')) === 'Switch to 2D view',
  `pitch ${(await pitchOf()).toFixed(1)}; ${await view.getAttribute('aria-label')}`,
);
await view.click();
const flattened = await until(async () => (await pitchOf()) < 0.5, 5000);
check(
  '  and a tap brings it back to 2D, kept',
  flattened && (await stored()) === '2d',
  `pitch ${(await pitchOf()).toFixed(1)}; stored ${await stored()}`,
);
await ctx6.close();

// The owner's rule (2026-11-26): 2D is a flat map, the buildings flat footprints however the
// map is tilted by hand; 3D raises them as the design does. In every design, and across a switch.
{
  const ctxB = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const pageB = await ctxB.newPage();
  await stubTiles(pageB);
  await open(pageB);
  const viewB = pageB.locator('[data-testid="map-view-pill"] button[aria-label^="Switch to"]');
  /** Every extrusion layer's height now: 0 where flat. */
  const heights = () =>
    pageB.evaluate(() => {
      const m = window.__map;
      return m
        .getStyle()
        .layers.filter((l) => l.type === 'fill-extrusion')
        .map((l) => JSON.stringify(m.getPaintProperty(l.id, 'fill-extrusion-height')));
    });
  const isFlat = (hs) => hs.length > 0 && hs.every((h) => h === '0');
  const isRaised = (hs) => hs.length > 0 && hs.every((h) => h !== '0' && h !== undefined);
  /** Another design picked on the Map Style card, the map's style in. */
  const otherDesign = async () => {
    await pageB.getByRole('button', { name: 'Map design' }).click();
    const other = pageB
      .locator('[data-testid="basemap-menu"] button[aria-pressed="false"]')
      .first();
    await other.click();
    await pageB.keyboard.press('Escape');
    await mapIdle(pageB);
  };
  const flat2d = await heights();
  await pageB.evaluate(() => {
    window.__map.jumpTo({ pitch: 50 });
  });
  const tiltedBy2d = await heights();
  check(
    'in 2D the buildings lie flat, and stay flat with the map tilted by hand',
    isFlat(flat2d) && isFlat(tiltedBy2d),
    JSON.stringify({ flat2d, tiltedBy2d }),
  );
  await viewB.click();
  await mapIdle(pageB);
  const raised3d = await heights();
  await otherDesign();
  const raisedOther = await heights();
  check(
    '  in 3D they stand as the design raises them, and in another design picked',
    isRaised(raised3d) && isRaised(raisedOther),
    JSON.stringify({ raised3d, raisedOther }),
  );
  await viewB.click();
  await mapIdle(pageB);
  const flatAgain = await heights();
  await otherDesign();
  const flatOther = await heights();
  check(
    '  back to 2D they lie flat, and in another design picked in 2D',
    isFlat(flatAgain) && isFlat(flatOther),
    JSON.stringify({ flatAgain, flatOther }),
  );
  await ctxB.close();
}

// ------------------------------------------------- the view with the camera on the commuter
// The camera that follows the commuter rests at the chosen view's tilt (restingPitch): coming back
// from the compass view, and as a fix lands while the camera tilts, the map and the button agree.
const ctx7 = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  geolocation: { ...P0, accuracy: 30 },
});
const page7 = await ctx7.newPage();
await stubTiles(page7);
await open(page7, { allowAfter: true });
const where7 = page7.locator('[data-testid="where"]');
const view7 = page7.locator('[data-testid="map-view-pill"] button[aria-label^="Switch to"]');
const pitch7 = () => page7.evaluate(() => window.__map.getPitch());
await where7.click();
await until(async () => (await where7.getAttribute('data-mode')) === 'TrackedLocation', 5000);
await face(page7, 120);
await where7.click();
await until(
  async () => (await where7.getAttribute('data-mode')) === 'TracksTheMapBasedOnCompassFacing',
  3000,
);
await mapIdle(page7);
await view7.click();
await face(page7, 160);
await mapIdle(page7);
await face(page7, 200);
await mapIdle(page7);
check(
  '3D picked in the compass view: the map tilts to 3D and holds it as the phone turns',
  Math.abs((await pitch7()) - want3d) < 0.5,
  `pitch ${(await pitch7()).toFixed(1)}`,
);
await view7.click();
await face(page7, 240);
await mapIdle(page7);
check(
  '  2D picked: flat, as the phone turns',
  (await pitch7()) < 0.5,
  `pitch ${(await pitch7()).toFixed(1)}`,
);
await view7.click();
await face(page7, 120);
await mapIdle(page7);
await where7.click();
await until(async () => (await where7.getAttribute('data-mode')) === 'TrackedLocation', 3000);
await mapIdle(page7);
check(
  '  3D again, back on TrackedLocation: the map is in 3D, as the button says',
  Math.abs((await pitch7()) - want3d) < 0.5 &&
    (await view7.getAttribute('aria-label')) === 'Switch to 2D view',
  `pitch ${(await pitch7()).toFixed(1)}; ${await view7.getAttribute('aria-label')}`,
);
await view7.click();
await page7.waitForTimeout(150);
await ctx7.setGeolocation({
  latitude: P0.latitude + 0.0002,
  longitude: P0.longitude,
  accuracy: 30,
});
await mapIdle(page7);
check(
  '  2D picked as a fix lands mid-tilt: the camera follows it and goes on to flat',
  (await pitch7()) < 0.5 && (await view7.getAttribute('aria-label')) === 'Switch to 3D view',
  `pitch ${(await pitch7()).toFixed(1)}; ${await view7.getAttribute('aria-label')}`,
);
await ctx7.close();

// ------------------------------------------------- the button's three looks, by every way in
/** A phone that allows its location from the start, so the page comes up on the commuter. */
const onThem = async (options = {}, init = null, arg = undefined) => {
  const context = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    geolocation: { ...P0, accuracy: 30 },
    permissions: ['geolocation'],
    ...options,
  });
  const phone = await context.newPage();
  if (init) await phone.addInitScript(init, arg);
  await stubTiles(phone);
  await open(phone);
  const where = phone.locator('[data-testid="where"]');
  const isIn = (look) => until(async () => (await where.getAttribute('data-mode')) === look, 8000);
  await isIn('TrackedLocation');
  await mapIdle(phone);
  return {
    context,
    phone,
    where,
    isIn,
    label: () => where.getAttribute('aria-label'),
    aloud: () => phone.getByTestId('where-aloud').textContent(),
    hasBeam: async () => (await overlay(phone).locator('[data-part="beam"]').count()) === 1,
  };
};

const keys = await onThem();
await keys.phone.evaluate(() => {
  const easeTo = window.__map.easeTo.bind(window.__map);
  window.__moves = [];
  window.__map.easeTo = (options, data) => {
    window.__moves.push(options.duration);
    return easeTo(options, data);
  };
});
await face(keys.phone, 90);
await until(keys.hasBeam, 3000);
check(
  'a phone with a compass shows its beam while the map is north up',
  (await keys.hasBeam()) && Math.abs((await camera(keys.phone)).bearing) < 0.5,
);
await keys.where.focus();
await keys.phone.keyboard.press('Enter');
const isTurnedByKey = await keys.isIn('TracksTheMapBasedOnCompassFacing');
await mapIdle(keys.phone);
check(
  'by the keyboard, Enter turns the map the way the phone faces, and a screen reader hears it',
  isTurnedByKey &&
    apart((await camera(keys.phone)).bearing, 90) < 1 &&
    (await keys.aloud()) === 'Map turns with you' &&
    (await keys.label()) === 'Put north up',
  `${await keys.aloud()}; ${await keys.label()}`,
);
await keys.phone.keyboard.press('Space');
const isNorthByKey = await keys.isIn('TrackedLocation');
await mapIdle(keys.phone);
check(
  '  Space puts north up, still following, and says so',
  isNorthByKey &&
    Math.abs((await camera(keys.phone)).bearing) < 0.5 &&
    (await keys.aloud()) === 'North is up' &&
    (await keys.label()) === 'Turn the map the way I face',
  `${await keys.aloud()}; ${await keys.label()}`,
);
await keys.phone.evaluate(() => window.__map.getCanvas().focus());
await keys.phone.keyboard.press('ArrowRight');
check(
  '  an arrow key that moves the map lets go of them, and says so',
  (await keys.isIn('TrackOwnLocation')) && (await keys.aloud()) === 'Not following you',
  await keys.aloud(),
);
await mapIdle(keys.phone);
await keys.where.focus();
await keys.phone.keyboard.press('Enter');
check(
  '  and Enter on the button comes back to them',
  (await keys.isIn('TrackedLocation')) && (await keys.aloud()) === 'Following you',
  await keys.aloud(),
);
await mapIdle(keys.phone);
// Turned in the page itself, 250 ms after the tap: a slow machine here would come after its glide.
await keys.where.evaluate((button) =>
  button.addEventListener(
    'click',
    () =>
      setTimeout(() => {
        const turned = { alpha: 260, absolute: true };
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', turned));
      }, 250),
    { once: true },
  ),
);
await keys.where.click();
await keys.isIn('TracksTheMapBasedOnCompassFacing');
await mapIdle(keys.phone);
await face(keys.phone, 120);
await mapIdle(keys.phone);
const moves = await keys.phone.evaluate(() => window.__moves.slice(-3));
check(
  'the phone turning as the tap glides takes what is left of its 800 ms; after it, a turn takes 200 ms',
  moves[0] === 800 && moves[1] > 200 && moves[1] < 800 && moves[2] === 200,
  moves.map(Math.round).join(', '),
);
await keys.phone.mouse.move(150, 120);
await keys.phone.mouse.down();
await keys.phone.mouse.move(110, 170, { steps: 6 });
await keys.phone.mouse.up();
const isLetGo = await keys.isIn('TrackOwnLocation');
await mapIdle(keys.phone);
const letGoAt = (await camera(keys.phone)).bearing;
await face(keys.phone, 200);
await mapIdle(keys.phone);
check(
  'the map moved by finger in the compass view lets go: it stops turning with the phone',
  isLetGo && apart((await camera(keys.phone)).bearing, letGoAt) < 0.5,
  `bearing ${letGoAt.toFixed(1)}, then ${(await camera(keys.phone)).bearing.toFixed(1)}`,
);
await keys.context.close();

// Less motion asked for: the map still turns, in steps of 15°, each in one frame.
const calm = await onThem({ reducedMotion: 'reduce' });
await face(calm.phone, 100);
await until(calm.hasBeam, 3000);
await calm.where.click();
await calm.isIn('TracksTheMapBasedOnCompassFacing');
await mapIdle(calm.phone);
/** Each bearing the map is drawn at while the phone turns from `from` to `to`, a degree at a time. */
const bearingsOver = (page, from, to) =>
  page.evaluate(
    async ([from, to]) => {
      const seen = [Math.round(window.__map.getBearing())];
      for (let h = from; h <= to; h++) {
        const alpha = 360 - h;
        window.dispatchEvent(
          new DeviceOrientationEvent('deviceorientationabsolute', { alpha, absolute: true }),
        );
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        const now = Math.round(window.__map.getBearing());
        if (now !== seen.at(-1)) seen.push(now);
      }
      return seen;
    },
    [from, to],
  );
const steps = await bearingsOver(calm.phone, 101, 146);
check(
  'with less motion asked for, the map turns with the phone in steps of 15°, with nothing between',
  steps.join() === '100,115,130,145',
  steps.join(),
);
await calm.context.close();

// An iPhone: it asks before it gives its compass, and only in a tap. Stood in for as Safari is,
// its `deviceorientation` carrying webkitCompassHeading once allowed. `known`: answered before.
const asIPhone = (known) => {
  delete window.ondeviceorientationabsolute;
  window.__asked = 0;
  window.__answer = 'denied';
  let isAllowed = known === 'granted';
  DeviceOrientationEvent.requestPermission = () => {
    if (known) return Promise.resolve(known);
    if (!navigator.userActivation.isActive)
      return Promise.reject(new DOMException('needs a tap', 'NotAllowedError'));
    window.__asked += 1;
    isAllowed = window.__answer === 'granted';
    return Promise.resolve(window.__answer);
  };
  window.__faceIPhone = (heading) => {
    if (!isAllowed) return;
    const event = new DeviceOrientationEvent('deviceorientation', { alpha: 10 });
    Object.defineProperty(event, 'webkitCompassHeading', { value: heading });
    window.dispatchEvent(event);
  };
};
const asked = (phone) => phone.evaluate(() => window.__asked);
const no = await onThem({}, asIPhone);
check(
  'an iPhone not asked yet: no beam, nothing asked as the page opens, and its button offers to turn',
  !(await no.hasBeam()) &&
    (await asked(no.phone)) === 0 &&
    (await no.label()) === 'Turn the map the way I face',
  `asked ${await asked(no.phone)}; ${await no.label()}`,
);
await no.where.click();
const refusal = no.phone.getByTestId('toast').getByText('Can’t turn the map');
check(
  '  asked by the tap, and refused: it says how to allow it, and stays north up, following',
  (await until(() => refusal.isVisible(), 4000)) &&
    (await asked(no.phone)) === 1 &&
    (await no.where.getAttribute('data-mode')) === 'TrackedLocation' &&
    !(await no.hasBeam()),
  `asked ${await asked(no.phone)}; ${await no.where.getAttribute('data-mode')}`,
);
check(
  '  the button now only brings the map back',
  (await no.label()) === 'Show where I am',
  await no.label(),
);
await no.where.click();
check(
  '  and the next tap takes the words back, asking nothing',
  (await until(async () => !(await refusal.isVisible()), 4000)) && (await asked(no.phone)) === 1,
  `asked ${await asked(no.phone)}`,
);
await no.context.close();

const before = await onThem({}, asIPhone, 'granted');
await until(async () => {
  await before.phone.evaluate(() => window.__faceIPhone(70));
  return before.hasBeam();
}, 3000);
check('an iPhone that said yes before: its beam shows with no tap', await before.hasBeam());
await before.context.close();
const never = await onThem({}, asIPhone, 'denied');
check(
  '  and one that said no before: nothing is said, and its button only brings the map back',
  (await until(async () => (await never.label()) === 'Show where I am', 3000)) &&
    (await never.phone.getByTestId('toast').count()) === 0,
  await never.label(),
);
await never.context.close();

const yes = await onThem({}, asIPhone);
await yes.phone.evaluate(() => {
  window.__answer = 'granted';
});
await yes.where.click();
await until(async () => (await asked(yes.phone)) === 1, 3000);
await until(async () => {
  await yes.phone.evaluate(() => window.__faceIPhone(70));
  return yes.hasBeam();
}, 2000);
const isTurnedByYes = await yes.isIn('TracksTheMapBasedOnCompassFacing');
await mapIdle(yes.phone);
check(
  '  asked and allowed: the same tap turns the map at its first reading, and the beam shows',
  isTurnedByYes && (await yes.hasBeam()) && apart((await camera(yes.phone)).bearing, 70) < 1,
  `bearing ${(await camera(yes.phone)).bearing.toFixed(1)}`,
);
await yes.context.close();

// ---------------------------------------------------------- location allowed from the start
// The browser allows location already: the locator starts with no tap (useFirstLook), and its
// first fix brings the camera to the commuter at the zoom the map opened at, about 1 km on the bar.
const ctx8 = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  geolocation: { ...P0, accuracy: 30 },
  permissions: ['geolocation'],
});
const page8 = await ctx8.newPage();
await stubTiles(page8);
await open(page8);
const where8 = page8.locator('[data-testid="where"]');
const isTracked8 = await until(
  async () => (await where8.getAttribute('data-mode')) === 'TrackedLocation',
  8000,
);
await mapIdle(page8);
const cam8 = await camera(page8);
const opening8 = await zoomFor(page8, 1000);
check(
  'location allowed from the start: the locator on with no tap, the camera on the commuter at about 1 km',
  isTracked8 &&
    (await overlay(page8).count()) === 1 &&
    (await centred(page8, P0)) < 4 &&
    Math.abs(cam8.zoom - opening8) < 0.05,
  `${await where8.getAttribute('data-mode')}; ${(await centred(page8, P0)).toFixed(1)} px off, zoom ${cam8.zoom.toFixed(2)} for ${opening8.toFixed(2)}`,
);

// ---------------------------------------------------------- the map follows the sheet
// The sheet dragged, thrown and settling: the commuter, and once the map is moved the ghost and the
// point under it, in the middle of the map in sight at every frame (sheet-follow.ts).
/**
 * Runs `act` on the sheet and measures each frame as drawn, until the sheet and the map rest: how
 * far `at` (or the ghost) was from the middle of the map above the sheet, at most and at the end,
 * and how many places the map stood in.
 */
const offWhile = async (page, at, act) => {
  await page.evaluate((point) => {
    const map = window.__map;
    const frames = [];
    const seen = { isOn: true, frames };
    window.__sheetFrames = seen;
    const { port1, port2 } = new window.MessageChannel();
    // After the frame's own callbacks, so the sheet and the map are both as it shows them.
    port1.onmessage = () => {
      const sheet = document.querySelector('[data-snap]:not([hidden])').getBoundingClientRect();
      const top = map.getContainer().getBoundingClientRect().top;
      const ghost = document
        .querySelector('[data-testid="middle-in-sight-dot"]')
        .getBoundingClientRect();
      const middle = (sheet.top - top) / 2;
      frames.push({
        middle,
        point: map.project(point).y - middle,
        ghost: ghost.height > 0 ? ghost.top + ghost.height / 2 - top - middle : null,
        y: Math.round(map.project(point).y),
      });
      if (seen.isOn) requestAnimationFrame(() => port2.postMessage(0));
    };
    port2.postMessage(0);
  }, at);
  await act();
  await cardsSettled(page);
  await mapIdle(page);
  return page.evaluate(() => {
    const { frames } = window.__sheetFrames;
    window.__sheetFrames.isOn = false;
    const last = frames.at(-1);
    const most = (values) => Math.max(0, ...values.filter((v) => v !== null).map(Math.abs));
    return {
      most: most(frames.map((f) => f.point)),
      end: Math.abs(last.point),
      // Usually, while the sheet moves: near 0 drawn in the sheet's frame, half a step a frame late.
      usual: frames
        .filter((f, i) => i > 0 && Math.abs(f.middle - frames[i - 1].middle) > 1)
        .map((f) => Math.abs(f.point))
        .sort((a, b) => a - b)
        .find((_, i, moving) => i >= Math.floor(moving.length / 2)),
      ghostMost: most(frames.map((f) => f.ghost)),
      hasGhost: last.ghost !== null,
      middle: last.middle,
      places: [...new Set(frames.map((f) => f.y))],
    };
  });
};
/** A finger on the sheet's top, moved `dy` px in `steps` and lifted, held first unless thrown. */
const dragSheet = async (page, dy, { steps = 20, isThrown = false } = {}) => {
  const cdp = await page.context().newCDPSession(page);
  const top = await page.evaluate(
    () => document.querySelector('[data-snap]:not([hidden])').getBoundingClientRect().top,
  );
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const from = { x: 195, y: top + 12 };
  await touch('touchStart', [from]);
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', [{ x: from.x, y: from.y + (dy * i) / steps }]);
    await page.waitForTimeout(16);
  }
  if (!isThrown) await page.waitForTimeout(150);
  await touch('touchEnd', []);
};
const fixPoint = [P0.longitude, P0.latitude];
/** A frame's worth of a fast finger: what a busy runner may draw the map behind the sheet by. */
const FRAME_PX = 30;
const told = (off) =>
  `at most ${off.most.toFixed(1)} px off, ${off.usual?.toFixed(1)} usually, ${off.end.toFixed(1)} at rest, the middle at ${off.middle.toFixed(0)}, ${off.places.length} places`;
const up8 = await offWhile(page8, fixPoint, () => dragSheet(page8, -500));
check(
  'the sheet dragged to its highest with the camera following: the commuter in the middle of the strip left, all the way',
  up8.most < FRAME_PX && up8.usual < 4 && up8.end < 2 && up8.middle < 30,
  told(up8),
);
const down8 = await offWhile(page8, fixPoint, () => dragSheet(page8, 300));
check(
  '  and down again: still there, the camera still following',
  down8.most < FRAME_PX &&
    down8.end < 2 &&
    (await where8.getAttribute('data-mode')) === 'TrackedLocation',
  `${told(down8)}, ${await where8.getAttribute('data-mode')}`,
);
const thrown8 = await offWhile(page8, fixPoint, () =>
  dragSheet(page8, 120, { steps: 5, isThrown: true }),
);
check(
  '  thrown: there through the throw and the settle',
  thrown8.most < FRAME_PX && thrown8.end < 2,
  told(thrown8),
);
// The map moved off the commuter: the point left in the middle is kept there, the ghost on it.
const cdp8 = await page8.context().newCDPSession(page8);
const pan8 = (type, touchPoints) => cdp8.send('Input.dispatchTouchEvent', { type, touchPoints });
await pan8('touchStart', [{ x: 250, y: 100 }]);
for (let i = 1; i <= 10; i++) {
  await pan8('touchMove', [{ x: 250 - 8 * i, y: 100 + 4 * i }]);
  await page8.waitForTimeout(16);
}
await page8.waitForTimeout(200);
await pan8('touchEnd', []);
await mapIdle(page8);
await page8.waitForTimeout(800);
const middle8 = await page8.evaluate(() => {
  const sheet = document.querySelector('[data-snap]:not([hidden])').getBoundingClientRect();
  return window.__map.unproject([195, sheet.top / 2]).toArray();
});
const moved8 = await offWhile(page8, middle8, () => dragSheet(page8, -150));
check(
  '  the map moved off them first: the point in the middle stays there, and the ghost on it',
  moved8.most < FRAME_PX && moved8.end < 2 && moved8.hasGhost && moved8.ghostMost < FRAME_PX,
  `${told(moved8)}; the ghost at most ${moved8.ghostMost.toFixed(1)}; ${await where8.getAttribute('data-mode')}`,
);
await ctx8.close();

// ---------------------------------------------------------- the sheet and its list, one scroll
/** The routes near's sheet and its list: where it rests, its top on the screen, how far scrolled. */
const surface = (page) =>
  page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="near"]:not([hidden])');
    const list = sheet.querySelector('[data-sheet-content]').children[2];
    return {
      snap: sheet.dataset.snap,
      top: Math.round(sheet.getBoundingClientRect().top),
      scrolled: Math.round(list.scrollTop),
      room: list.scrollHeight - list.clientHeight,
    };
  });
/**
 * A finger on the list from `y`, moved `dy` px at `speed` px/ms by its own timestamps, and lifted
 * moving (a flick) or, `isHeld`, once still. What the surface is at its most while the finger is
 * down, as it has just lifted, and how it rests.
 */
const swipeList = async (page, y, dy, speed, { isHeld = false } = {}) => {
  const cdp = await page.context().newCDPSession(page);
  const steps = Math.max(8, Math.round(Math.abs(dy) / 40));
  const gap = Math.abs(dy) / speed / steps;
  const startedAt = Date.now();
  const touch = (type, at, touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: (startedAt + at) / 1000 });
  await touch('touchStart', 0, [{ x: 195, y }]);
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', i * gap, [{ x: 195, y: y + (dy * i) / steps }]);
    await page.waitForTimeout(Math.max(0, startedAt + i * gap - Date.now()));
  }
  if (isHeld) await page.waitForTimeout(250);
  const held = await surface(page);
  await touch('touchEnd', isHeld ? Date.now() - startedAt : steps * gap + 4, []);
  const lifted = await surface(page);
  let last = '';
  await until(async () => {
    const now = JSON.stringify(await surface(page));
    const isStill = now === last;
    last = now;
    await page.waitForTimeout(250);
    return isStill;
  }, 8000);
  return { held, lifted, rest: await surface(page) };
};
const toldSurface = (s) => `${s.snap}, its top at ${s.top}, scrolled ${s.scrolled} of ${s.room}`;
/** The sheet put at Low by a slow pull on its top, held before it lifts. */
const toLow = async (page) => {
  await page.evaluate(() => {
    document.querySelector(
      '[data-testid="near"]:not([hidden]) [data-sheet-content]',
    ).children[2].scrollTop = 0;
  });
  const { top, snap } = await surface(page);
  if (snap !== 'low') await dragSheet(page, 700 - top);
  await cardsSettled(page);
};
const oneScrollPage = async (options = {}) => {
  const context = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    geolocation: { ...P0, accuracy: 30 },
    permissions: ['geolocation'],
    ...options,
  });
  const page = await context.newPage();
  await stubTiles(page);
  await open(page);
  await page.waitForSelector('[data-testid="near"]:not([hidden])');
  await cardsSettled(page);
  await toLow(page);
  return page;
};
const pageOne = await oneScrollPage();
const lowOne = await surface(pageOne);
const flickedUp = await swipeList(pageOne, lowOne.top + 48, -200, 1.5);
const followedPx = lowOne.top - flickedUp.held.top;
check(
  'a flick up on the list at Low: the sheet at full height and the list scrolled on, in one gesture',
  lowOne.snap === 'low' &&
    lowOne.room > 300 &&
    // Under the finger until it lifts, from where it took hold (DRAG_PX), wherever it landed:
    // the search field at the sheet's top, pressed, does not raise the sheet by itself. Its last
    // move may still wait for a frame.
    followedPx > 100 &&
    followedPx <= 200 - 24 + 3 &&
    flickedUp.rest.snap === 'full' &&
    flickedUp.rest.scrolled > 100,
  `from ${toldSurface(lowOne)}; held ${toldSurface(flickedUp.held)}; now ${toldSurface(flickedUp.rest)}`,
);
// A second flick before the sheet is up, as a hurried commuter does: caught, and sent on.
await toLow(pageOne);
const hurried = surface(pageOne).then(({ top }) => swipeList(pageOne, top + 48, -120, 0.6));
await pageOne.waitForFunction(
  () =>
    document.querySelector('[data-testid="near"]:not([hidden])').dataset.snap === 'full' ||
    document
      .querySelector('[data-testid="near"]:not([hidden])')
      .style.transitionDuration.endsWith('ms'),
);
const second = await swipeList(pageOne, 700, -200, 1.5);
await hurried;
check(
  '  flicked again while the sheet is on its way up: still to full and on into the list',
  second.rest.snap === 'full' && second.rest.scrolled > 100,
  toldSurface(second.rest),
);
// The keyboard scrolls the list to its top and past it: the sheet stays where it is.
await pageOne.evaluate(() => {
  const list = document.querySelector('[data-testid="near"]:not([hidden]) [data-sheet-content]')
    .children[2];
  list.querySelector('button')?.focus({ preventScroll: true });
});
for (const key of ['PageUp', 'PageUp', 'Home', 'PageUp', 'ArrowUp']) {
  await pageOne.keyboard.press(key);
  await pageOne.waitForTimeout(250);
}
const keyed = await surface(pageOne);
check(
  '  the keyboard scrolls the list back to its top, and the sheet stays at full height',
  keyed.snap === 'full' && keyed.scrolled === 0 && keyed.top === flickedUp.rest.top,
  toldSurface(keyed),
);
await swipeList(pageOne, 600, -300, 1.5);
const scrolledOne = await surface(pageOne);
const flungDown = await swipeList(pageOne, 300, 300, 2.5);
check(
  '  flung down, the list runs to its top and the same gesture brings the sheet down',
  scrolledOne.scrolled > 300 &&
    flungDown.held.scrolled > 0 &&
    flungDown.rest.scrolled === 0 &&
    flungDown.rest.top > flickedUp.rest.top + 100,
  `from ${toldSurface(scrolledOne)}; as the finger lifted ${toldSurface(flungDown.held)}; now ${toldSurface(flungDown.rest)}`,
);
// Raised part of the way first: one finger has only the screen's height to go.
await toLow(pageOne);
await dragSheet(pageOne, -350);
await cardsSettled(pageOne);
const partWay = await surface(pageOne);
const slowUp = await swipeList(pageOne, 740, -(partWay.top + 24 + 150), 0.8, { isHeld: true });
check(
  'a slow drag up: the sheet follows to full height, then the list scrolls under the same finger',
  partWay.snap === 'free' &&
    slowUp.held.top <= flickedUp.rest.top + 1 &&
    Math.abs(slowUp.held.scrolled - 150) <= 3 &&
    slowUp.rest.snap === 'full' &&
    slowUp.rest.scrolled === slowUp.held.scrolled,
  `from ${toldSurface(partWay)}; held ${toldSurface(slowUp.held)}; now ${toldSurface(slowUp.rest)}`,
);
const slowDown = await swipeList(pageOne, 250, 450, 0.8, { isHeld: true });
check(
  '  and back: the list to its top, then the sheet down under the same finger, resting where it is let go',
  slowDown.held.scrolled === 0 &&
    slowDown.held.top > flickedUp.rest.top + 200 &&
    Math.abs(slowDown.rest.top - slowDown.held.top) <= 2,
  `held ${toldSurface(slowDown.held)}; now ${toldSurface(slowDown.rest)}`,
);
await pageOne.context().close();

// ---------------------------------------------------------- full height: the top of the screen
/** The phone's status bar the page runs behind, as an iPhone's Home Screen gives it. */
const INSET = 47;
const runBehindStatusBar = async (page, top) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top } });
};
/** The routes near's top: the sheet, its grabber and search field, and the phone's status bar. */
const topOfSheet = (page) =>
  page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="near"]:not([hidden])');
    const grabber = sheet.querySelector('[data-sheet-grabber]');
    const field = sheet.querySelector('input');
    return {
      snap: sheet.dataset.snap,
      top: sheet.getBoundingClientRect().top,
      grabber: Number(getComputedStyle(grabber).opacity),
      field: Math.round(field.getBoundingClientRect().top),
      bar: document.querySelector('meta[name="theme-color"]').content,
      // What is drawn at the very top of the screen: the sheet, not the map.
      isTopSheet: sheet.contains(document.elementFromPoint(195, 1)),
    };
  });
const toldTop = (t) => JSON.stringify(t);
const WHITE = 'rgb(255, 255, 255)';
/** A finger on the list at full height, pulled `dy` px down and held there. Gives what lifts it. */
const pullAndHold = async (page, dy) => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: 195, y: 400 }]);
  for (let y = 4; y <= dy; y += 4) {
    await touch('touchMove', [{ x: 195, y: 400 + y }]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(150);
  return () => touch('touchEnd', []);
};
const isAtTop = (t, inset) =>
  t.snap === 'full' &&
  t.top === 0 &&
  t.isTopSheet &&
  t.grabber === 0 &&
  t.field === inset + 12 &&
  t.bar === WHITE;
const pageTop = await oneScrollPage();
const lowTop = await topOfSheet(pageTop);
for (const inset of [0, INSET]) {
  await runBehindStatusBar(pageTop, inset);
  await toLow(pageTop);
  await dragSheet(pageTop, -720);
  await cardsSettled(pageTop);
  await until(async () => isAtTop(await topOfSheet(pageTop), inset), 3000);
  const full = await topOfSheet(pageTop);
  check(
    `full height, a status bar of ${inset} over the page: white to the top, no map, no handle, the field 12 under the bar`,
    isAtTop(full, inset) && lowTop.grabber === 1 && lowTop.bar !== WHITE,
    `at Low ${toldTop(lowTop)}; at full ${toldTop(full)}`,
  );
  const letGo = await pullAndHold(pageTop, 40);
  const pulled = await topOfSheet(pageTop);
  await letGo();
  check(
    '  pulled down a little and held: the handle is coming back, the status bar the map’s again',
    pulled.top > 4 &&
      pulled.top < 64 &&
      Math.abs(pulled.grabber - pulled.top / 64) < 0.05 &&
      pulled.bar === lowTop.bar,
    toldTop(pulled),
  );
  await cardsSettled(pageTop);
  await toLow(pageTop);
  const back = await topOfSheet(pageTop);
  check(
    '  left: the handle back whole, the field where it was under it',
    back.grabber === 1 && Math.round(back.field - back.top) === lowTop.field - lowTop.top,
    toldTop(back),
  );
}
// With no handle drawn, a screen reader and the keyboard still lower it.
await dragSheet(pageTop, -720);
await cardsSettled(pageTop);
const lowerer = pageTop.getByRole('button', { name: 'Sheet at full height. Lower it a third' });
const isSaid = (await lowerer.count()) === 1;
await lowerer.focus();
await pageTop.waitForTimeout(100);
const focused = await lowerer.evaluate((el) => {
  const { top, height } = el.getBoundingClientRect();
  return { top: Math.round(top), height: Math.round(height) };
});
await pageTop.keyboard.press('Enter');
await cardsSettled(pageTop);
const stepped = await topOfSheet(pageTop);
check(
  '  a screen reader finds the sheet’s button at full height, the keyboard shows it, and it lowers the sheet',
  isSaid && focused.top === INSET && focused.height > 10 && stepped.snap === 'free',
  `${JSON.stringify(focused)}; then ${toldTop(stepped)}`,
);
// A route opened from full height: its card glides down from the top, not there at once at its height.
await dragSheet(pageTop, -720);
await cardsSettled(pageTop);
const glidedFrom = await pageTop.evaluate(async () => {
  document.querySelector('[data-testid="near"] [data-testid="near-item"]').click();
  for (let i = 0; i < 120; i++) {
    await new Promise(requestAnimationFrame);
    const card = document.querySelector('[data-testid="card"]:not([hidden])');
    if (card) return { top: card.getBoundingClientRect().top, glides: card.getAnimations().length };
  }
  return null;
});
await cardsSettled(pageTop);
const barOnCard = await pageTop.evaluate(
  () => document.querySelector('meta[name="theme-color"]').content,
);
check(
  '  a route opened from full height: its card glides in from there, the status bar the map’s again',
  glidedFrom?.glides === 1 && glidedFrom.top < 84 && barOnCard === lowTop.bar,
  `${JSON.stringify(glidedFrom)}; the bar ${barOnCard}`,
);
await pageTop.context().close();

const pageTopStill = await oneScrollPage({ reducedMotion: 'reduce' });
await dragSheet(pageTopStill, -720);
await cardsSettled(pageTopStill);
const fullStill = await topOfSheet(pageTopStill);
const letGoStill = await pullAndHold(pageTopStill, 40);
const pulledStill = await topOfSheet(pageTopStill);
await letGoStill();
check(
  '  less motion asked for: the handle is gone at the top and whole the moment the sheet leaves it',
  isAtTop(fullStill, 0) && pulledStill.top > 4 && pulledStill.top < 64 && pulledStill.grabber === 1,
  `${toldTop(fullStill)}; pulled ${toldTop(pulledStill)}`,
);
await pageTopStill.context().close();

const pageStill = await oneScrollPage({ reducedMotion: 'reduce' });
const lowStill = await surface(pageStill);
const upStill = await swipeList(pageStill, lowStill.top + 48, -200, 1.5);
const glides = await pageStill.evaluate(
  () => document.querySelector('[data-testid="near"]:not([hidden])').getAnimations().length,
);
const downStill = await swipeList(pageStill, 300, 420, 2.5);
check(
  'less motion asked for: the same ends, the sheet at full and the list scrolled on, and down again, with no glide',
  upStill.rest.snap === 'full' &&
    upStill.rest.scrolled > 100 &&
    // There at once, as the finger lifts.
    upStill.lifted.top === upStill.rest.top &&
    upStill.lifted.scrolled === upStill.rest.scrolled &&
    glides === 0 &&
    downStill.rest.scrolled === 0 &&
    downStill.rest.top > upStill.rest.top + 100,
  `up ${toldSurface(upStill.rest)}; down ${toldSurface(downStill.rest)}`,
);
await pageStill.context().close();

// Asked for less motion: the same end, in one move as the sheet rests.
const ctxLess = await b.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  geolocation: { ...P0, accuracy: 30 },
  permissions: ['geolocation'],
  reducedMotion: 'reduce',
});
const pageLess = await ctxLess.newPage();
await stubTiles(pageLess);
await open(pageLess);
await until(async () => (await centred(pageLess, P0)) < 4, 8000);
await mapIdle(pageLess);
const less = await offWhile(pageLess, fixPoint, () => dragSheet(pageLess, -200));
check(
  '  less motion asked for: the map moves once, as the sheet rests, to the same place',
  less.end < 2 && less.places.length === 2,
  `${less.end.toFixed(1)} px off at rest, at ${less.places.join(', ')} down the map`,
);
await ctxLess.close();

// ---------------------------------------------------------- a walk along real streets
// Where the basemap is the real one (a live run): at Quiapo Church, whose streets the street walk's
// own tests walk on the real tiles (street-walk-test.mjs), a route near opened walks along them,
// not the straight line.
if (process.env.PARA_LIVE_SERVICES) {
  const QUIAPO = { longitude: 120.9837, latitude: 14.5987 };
  const ctx9 = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    geolocation: { ...QUIAPO, accuracy: 10 },
    permissions: ['geolocation'],
  });
  const page9 = await ctx9.newPage();
  await open(page9);
  const rows9 = page9.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]');
  await until(async () => (await rows9.count()) > 0, 10000);
  await rows9.first().click();
  const isSettled9 = (w) => w.line.length > 2 || (w.line.length === 2 && w.isLighter);
  await until(async () => isSettled9(await walkOn(page9)), 15000);
  const walk9 = await walkOn(page9);
  const streets9 =
    walk9.line.length >= 2 ? await streetsAround(page9, walk9.line[0], walk9.line.at(-1)) : null;
  check(
    'on the real basemap, a route near Quiapo Church opened: its walk along the streets',
    walk9.line.length > 2 && !walk9.isLighter,
    JSON.stringify({
      points: walk9.line.length,
      ends: walk9.line.length >= 2 ? [walk9.line[0], walk9.line.at(-1)] : null,
      because: walk9.because,
      streets: streets9,
    }),
  );
  await ctx9.close();

  // Deep in Ninoy Aquino Parks & Wildlife Center (Quezon Avenue by Agham Road), where the owner saw
  // a straight walk: a walk is drawn, and why it is straight, if it is, is reported (straightBecause).
  // Not a check of the street walk: its footpaths there are for our own walking router to take on.
  const PARK = { longitude: 121.0436, latitude: 14.6511 };
  const ctx10 = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    geolocation: { ...PARK, accuracy: 10 },
    permissions: ['geolocation'],
  });
  const page10 = await ctx10.newPage();
  await open(page10);
  const rows10 = page10.locator('[data-testid="near"]:not([hidden]) [data-testid="near-item"]');
  const hasRows10 = await until(async () => (await rows10.count()) > 0, 10000);
  if (hasRows10) {
    await rows10.first().click();
    await until(async () => isSettled9(await walkOn(page10)), 15000);
  }
  const walk10 = await walkOn(page10);
  check(
    'on the real basemap, a start deep in Ninoy Aquino Parks: a walk drawn, why straight reported',
    walk10.line.length >= 2,
    JSON.stringify({
      hasRows: hasRows10,
      points: walk10.line.length,
      isLighter: walk10.isLighter,
      because: walk10.because,
      ends: walk10.line.length >= 2 ? [walk10.line[0], walk10.line.at(-1)] : null,
      streets:
        walk10.line.length >= 2
          ? await streetsAround(page10, walk10.line[0], walk10.line.at(-1))
          : null,
    }),
  );
  await ctx10.close();
}

await b.close();
tally();
