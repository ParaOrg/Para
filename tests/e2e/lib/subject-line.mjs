// The saved lines the drawing suites draw on and follow, by id (SUBJECT_LINES, lines of the kept
// map in fixtures/route-tables.mjs), so every run clicks the same roads and the router's recorded
// answers fit. On a run with the stand-ins the pinned line is there with no overview, or the run
// fails by name. On a live run editors change the lines, and any save gives a line an overview
// (migration 0009), so a pinned line can lose its full shape at any time and nothing in the repo
// can say which lines still have none: there, where the studio's list gives a pinned line an
// overview, lacks it or no longer fits the suite (as more lines come to share its roads), the
// longest jeepney line the list gives none, and that fits, stands in, with a warning
// naming it, never one another pinned id already stands for.
import { SUBJECT_LINES } from '../fixtures/route-tables.mjs';
import { IS_LIVE } from './stand-ins.mjs';

/** The mode a live run's stand-in line is taken from: a jeepney runs on streets the router snaps to. */
const STAND_IN_MODE = 'jeepney';

/**
 * The drawn-on line's vertex the drawing suites centre on, and extend-test cuts at. The router's
 * answers (fixtures/osrm/answers.json) were recorded with the camera there. Not the line's middle
 * vertex: a vertex more or less anywhere on the line, in a newer map kept, would move its middle,
 * every click with it, and the recorded answers would no longer match.
 */
const SUBJECT_CENTRE = [121.055611, 14.730137];

/**
 * The index in `line` (a subject line's coordinates) of SUBJECT_CENTRE. On a run with the
 * stand-ins the pinned line passes it, or the run fails by name. On a live run, where the line
 * may be another, its middle vertex where it does not.
 */
export const centreIndex = (line) => {
  const at = line.findIndex(
    ([lng, lat]) =>
      Math.abs(lng - SUBJECT_CENTRE[0]) < 1e-9 && Math.abs(lat - SUBJECT_CENTRE[1]) < 1e-9,
  );
  if (at >= 0) return at;
  if (!IS_LIVE) {
    throw new Error(
      `subject line no longer passes ${SUBJECT_CENTRE}: set SUBJECT_CENTRE to one of its vertices and re-record (tests/e2e/README.md)`,
    );
  }
  return Math.floor(line.length / 2);
};

/**
 * On a live run, the line each pinned id has stood for so far in this suite, so two pinned ids
 * (extend-test's drawn-on and followed lines) never fall back to the same line.
 */
const chosenFor = new Map();
const choose = (id, line) => {
  chosenFor.set(id, line.properties.id);
  return line;
};

/**
 * A subject line's feature among the saved-routes source's `features`: the drawn-on one unless
 * named. `overviews` is watchOverviews' map, read for a live run's stand-in. `fits` is what the
 * suite needs of the line beyond having no overview: on a live run a pinned line that fails it is
 * passed over, and the stand-in is the longest line that passes. On a run with the stand-ins it is
 * not asked: the pinned line is the one the router's answers were recorded on.
 */
export const subjectLine = (features, overviews, id = SUBJECT_LINES.drawnOn, fits = () => true) => {
  const lines = features.filter(
    (f) => f.geometry?.type === 'LineString' && (f.geometry.coordinates?.length ?? 0) > 1,
  );
  const pinned = lines.find((f) => f.properties?.id === id);
  if (!IS_LIVE) {
    if (pinned) return pinned;
    throw new Error(
      `subject line ${id} not in the kept map; re-pick and re-record (tests/e2e/README.md)`,
    );
  }
  if (pinned && !overviews.has(id)) {
    throw new Error(`pinned line ${id} was not in the studio's list`);
  }
  if (pinned && overviews.get(id) === null && fits(pinned)) return choose(id, pinned);
  const pins = new Set(Object.values(SUBJECT_LINES));
  const takenByOthers = new Set(
    [...chosenFor].filter(([pin]) => pin !== id).map(([, lineId]) => lineId),
  );
  const candidates = lines.filter(
    (f) =>
      f.properties?.mode === STAND_IN_MODE &&
      overviews.get(f.properties.id) === null &&
      !pins.has(f.properties.id) &&
      !takenByOthers.has(f.properties.id),
  );
  let why = 'is not';
  if (pinned) why = overviews.get(id) === null ? 'does not fit' : 'has an overview';
  const longest = candidates
    .sort((a, b) => b.geometry.coordinates.length - a.geometry.coordinates.length)
    .find(fits);
  if (!longest) {
    throw new Error(
      `subject line ${id} ${why} in the live tables, and every other ${STAND_IN_MODE} line the studio lists has an overview, is already a subject or does not fit`,
    );
  }
  console.log(
    `::warning::subject line ${id} ${why} in the live tables; using the longest ${STAND_IN_MODE} line without an overview that fits, ${longest.properties.id} (${longest.properties.name}, ${longest.geometry.coordinates.length} points)`,
  );
  return choose(id, longest);
};

/**
 * The directions' overviews as the studio reads them (its list of route_variant), by id, kept up
 * to date on every read. Call it before the page loads.
 */
export const watchOverviews = (page) => {
  const overviews = new Map();
  page.on('response', async (response) => {
    const url = response.url();
    if (!url.includes('/rest/v1/route_variant') || !url.includes('overview')) return;
    const rows = await response.json().catch(() => null);
    if (!Array.isArray(rows)) return;
    for (const row of rows) if ('overview' in row) overviews.set(row.id, row.overview);
  });
  return overviews;
};

/**
 * That a subject line has no overview, so the map draws its full shape, which `needs` relies on.
 * The stand-ins never give the pinned lines one (fixtures/route-tables.mjs), and on a live run
 * subjectLine has already passed over a pinned line that has one: this guards both.
 */
export const assertNoOverview = (overviews, id, needs) => {
  if (!overviews.has(id)) throw new Error(`pinned line ${id} was not in the studio's list`);
  if (overviews.get(id) !== null) {
    throw new Error(
      `pinned line ${id} now has an overview${IS_LIVE ? ' live' : ''}; ${needs} needs an overview-null line, re-pick`,
    );
  }
};
