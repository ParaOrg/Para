// The published map against itself: do its lines, links and ends agree?
//
//   npm run check:data                          public/data/index.v6.json and its lines/
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/checks/check-map-data.mjs [file] [--markdown out.md]
//
// The file is the index (schema 2 since 2026-09-29; 3, the train lines in,
// 4, the ferry too, since 2026-10-03, and 5, loops too, since 2026-10-17): each direction's line is read from lines/<id>.json beside it, and a direction whose line file is
// missing or is not its own is a problem. A schema 1 file (map.json, every
// line in it) is read as it is.
//
// The publish workflow runs this on the file it has just written, before
// the commit. A *problem* is a file the app cannot show honestly — a link to
// a hotspot that is not there, a route whose end hotspot is missing, an id
// twice — and stops the publish. A *warning* is data for the owner to look
// at in the studio — a line that ends far from its terminal, a hintuan the
// line passes without being linked to it, a link to one it never reaches —
// or, for line files whose orange stretches the app will not take (below),
// the publish to look at, listed apart; either way the map is published as
// it is, with the warnings on the run's summary page and in the issue the
// workflow keeps (.github/workflows/publish-map.yml).
//
// The rules are the app's own (src/features/routes/geo/pass.ts): a direction
// passes a hotspot when its line comes within PASS_WITHIN_M of the box,
// which is what the studio links on save and what the public map paints
// orange; and a road route also stops at a hintuan beside its line
// (src/features/routes/model/stops-along.ts, ADR 0013). Judged here on the
// published line, which lies within half a metre of the drawn one, so a pass,
// and the beside reach, are only doubted beyond that half metre. A box may
// say its bound (ADR 0021): a direction going the other way past it owes no
// link, and one it has is a warning. So is a place lost by it: a direction
// that skips one box of a place and is not linked to the other it is owed, as
// when only the first of the place's boxes was published.
//
// A line file that carries its orange stretches (`pass`, since 2026-10-05,
// the cheap-phone plan, step 13: src/features/routes/model/line-pass.ts) has them worked
// out again here, against this file's hotspots, as the app would. Where
// their key is the one this file's hotspots give, the app paints them as
// they are: stretches that are not the ones the line and the hotspots make,
// beyond a unit of the sixth decimal (what the publish rounds everything
// else to), are a problem. Stretches under another key, or unreadable, the
// app does not take: it works them out itself, on the phone, as before
// step 13. Against the index the app reads (MAP_FILE_SCHEMA's,
// index.v6.json) that is a warning, so the owner's issue opens (the owner's
// answer to question T of the cheap-phone report, 2026-10-06): the publish
// writes every line file against that very index, so in its run only a
// fault in the publish can make them differ; on the committed map (npm run
// check:data), a line file changed by hand or kept from another publish
// too. Against an older index, shape 3's or 2's, it stays a note: the line
// files are written for the newest, and an older one may lack a hintuan
// they were worked out against (none on the map of 2026-10-05).
//
// Checked with the index the app reads, and not with an older one: the fares file beside it, for
// the commuter apps (fare-file-check.mjs). A problem there stops the publish too.
import { existsSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PASS_WITHIN_M, passBounds } from '../../src/features/routes/geo/pass.ts';
import { boundIndex } from '../../src/features/routes/model/bound-rule.ts';
import { hotspotLabel, hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { toDirection } from '../../src/features/routes/model/direction-schema.ts';
import { toHotspot, toHotspotLink } from '../../src/features/routes/model/hotspot-schema.ts';
import {
  FERRY_LINES,
  LINES,
  LOOP_CLOSED_M,
  RAIL_LINES,
  isClosedLine,
  isFerry,
  isLoop,
  isRail,
  servedBy,
} from '../../src/features/routes/model/routes.ts';
import { stationIndex } from '../../src/features/routes/model/rail-fares.ts';
import {
  bboxOf,
  bboxesOverlap,
  haversine,
  lineLength,
  sliceLine,
} from '../../src/shared/utils/geo.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { firstNearIndex } from '../../src/features/routes/geo/pass.ts';
import { linePass, passBoxes } from '../../src/features/routes/model/line-pass.ts';
import { BESIDE_WITHIN_M } from '../../src/features/routes/geo/beside.ts';
import { travelEndsOf } from '../../src/features/routes/model/beside-source.ts';
import { placeKey } from '../../src/features/routes/model/places.ts';
import { besideIndex, placesPassed } from '../../src/features/routes/model/stops-along.ts';
import { readablePass } from '../../src/features/routes/model/published-pass.ts';
import { travelLine } from '../../src/features/routes/model/ride.ts';
import { stopsOn, withDirections } from '../../src/features/routes/model/skips-box.ts';
import { listedAlong } from '../../src/features/routes/model/timeline.ts';
import { FARE_FILE_URL } from '../../src/features/routes/published/fare-file-schema.ts';
import { MAP_FILE_SCHEMA, MAP_FILE_URL } from '../../src/features/routes/published/map-file.ts';
import { isBusway } from '../../src/features/routes/model/busway.ts';
import { laneSideNotes } from '../publish/lane-sides.mjs';
import { boundFindings, entryPointWarnings } from './bound-checks.mjs';
import { fareFileProblems } from './fare-file-check.mjs';

/** The first shape whose readers take a loop (0021), and the first that take the EDSA Carousel. */
const LOOP_SCHEMA = 5;
const BUSWAY_SCHEMA = 6;
import {
  indexOutlineSchema,
  indexSchema,
} from '../../src/features/routes/published/index-schema.ts';

/** The ids of the boxes a direction's line file lists as beside its line; none when it lists none, or nothing readable. */
const besideIdsOf = (v) =>
  Array.isArray(v.beside) ? v.beside.map((b) => b?.id).filter((id) => typeof id === 'string') : [];

/**
 * A direction's beside stretches as its line file brings them (line-pass.ts):
 * each listed box, as this file has it, where its stretch lies, and the
 * stretch itself, last in `pass`, one each. None when the file has none, or
 * nothing readable, and then its key tells.
 */
function besideOfFile(v, hotspotById) {
  if (!Array.isArray(v.beside) || !readablePass(v.pass) || v.beside.length > v.pass.length)
    return [];
  const first = v.pass.length - v.beside.length;
  return v.beside.flatMap((b, i) => {
    const hotspot = hotspotById.get(b?.id);
    return hotspot ? [{ hotspot, from: b.from, to: b.to, stretch: v.pass[first + i] }] : [];
  });
}

/**
 * Whether the app cuts a ride at the row of `s`'s place, by its own rule (rideCut in
 * src/features/routes/model/ride.ts): a box of the place the published line stops at as it passes,
 * 5 m exactly, or one the line file lists beside it. Neither, and a pick of the row prices nothing.
 */
function appCutsAt(v, s, stops, hotspotById) {
  const key = placeKey(s);
  const ofPlace = stops.filter((o) => placeKey(o) === key);
  const passed = stopsOn(travelLine(v, stops), ofPlace, v).length > 0;
  return passed || besideOfFile(v, hotspotById).some((b) => placeKey(b.hotspot) === key);
}

/** How far a line's first or last point may sit from the hotspot it leaves from or arrives at. */
export const END_WITHIN_M = 50;
/** The published line lies within this of the drawn one: MAX_DEVIATION_M in scripts/publish/assemble.mjs. */
const PUBLISHED_WITHIN_M = 0.5;

/** Metres from a point to a hotspot: to its box's edge (0 inside), or to its point when it has no box. */
function toHotspotM(p, s) {
  const ring = hotspotRing(s);
  return ring.length >= 3 ? distanceToRingM(p, ring) : haversine(p, s.point.coordinates);
}

/** How far a stored stretch's point may be from the one worked out again: a unit of the sixth decimal, about 0.1 m. */
export const PASS_TOLERANCE = 1e-6;

/** True when two lists of stretches are the same, point for point, within PASS_TOLERANCE. */
export function sameStretches(a, b) {
  return (
    a.length === b.length &&
    a.every(
      (s, i) =>
        s.length === b[i].length &&
        s.every(
          (p, j) =>
            Math.abs(p[0] - b[i][j][0]) <= PASS_TOLERANCE &&
            Math.abs(p[1] - b[i][j][1]) <= PASS_TOLERANCE,
        ),
    )
  );
}

/** The nearest the line comes to the box, sampled every 2 m; only for a warning's wording. */
function nearestM(line, ring) {
  let best = Infinity;
  for (let i = 0; i < line.length; i++) {
    best = Math.min(best, distanceToRingM(line[i], ring));
    if (i === 0) continue;
    const [a, b] = [line[i - 1], line[i]];
    const steps = Math.ceil(haversine(a, b) / 2);
    for (let t = 1; t < steps; t++)
      best = Math.min(
        best,
        distanceToRingM(
          [a[0] + ((b[0] - a[0]) * t) / steps, a[1] + ((b[1] - a[1]) * t) / steps],
          ring,
        ),
      );
  }
  return best;
}

/**
 * How the one warning that is the publish's to look at, not the studio's,
 * ends: a line file's orange stretches the app will not take against the
 * index it reads (the owner's answer to question T of the cheap-phone
 * report, 2026-10-06). markdownReport lists it under a heading of its own.
 */
const FOR_THE_PUBLISH = 'the publish to look at (scripts/publish/line-file.mjs), not the studio';

/**
 * Every problem, warning and note about a published map (the parsed file).
 * Problems mean "do not publish"; warnings mean "publish, and tell the owner".
 */
/**
 * The file's rows in the glossary's names (toDirection, toHotspot,
 * toHotspotLink: the reader's own translation), read as they are, so a map
 * of shape 1, whose lines are whole, and a row short of a field are checked
 * too, each by the rule that reads it. A direction's orange stretches, when
 * the line file brought them (readPublished), ride along.
 */
export function asModel(file) {
  if ('directions' in file) return file;
  const { variants, stops, published_at, ...rest } = file;
  const links = file.links.map(toHotspotLink);
  return {
    ...rest,
    publishedAt: published_at,
    directions: variants.map((v) => ({
      ...toDirection(v),
      ...('pass' in v || 'passKey' in v ? { pass: v.pass, passKey: v.passKey } : {}),
      ...('beside' in v ? { beside: v.beside } : {}),
    })),
    hotspots: withDirections(stops.map(toHotspot), links),
    links,
  };
}

/** Whether `file` is a map at all, in either shape: the reader's own pre-check (index-schema.ts). */
const isMap = (file) =>
  file && 'directions' in file
    ? ['directions', 'hotspots', 'links'].every((k) => Array.isArray(file[k]))
    : indexOutlineSchema.safeParse(file).success;

export function checkMapData(file) {
  const problems = [];
  const warnings = [];
  const notes = [];
  // What makes a file a map at all: the reader's own pre-check (index-schema.ts);
  // readPublished reads a published index with the whole schema.
  if (!isMap(file)) {
    problems.push('not a published map: no variants, stops and links');
    return { problems, warnings, notes, counts: { directions: 0, hotspots: 0, links: 0 } };
  }
  const { directions: variants, hotspots: stops, links } = asModel(file);

  const hotspotById = new Map();
  for (const s of stops) {
    if (hotspotById.has(s.id)) problems.push(`hotspot id ${s.id} appears twice`);
    hotspotById.set(s.id, s);
  }
  const directionById = new Map();
  /** The directions each loop route has: a loop is one way round. */
  const loopDirections = new Map();
  for (const v of variants) {
    if (directionById.has(v.id)) problems.push(`direction id ${v.id} appears twice`);
    directionById.set(v.id, v);
    if (isLoop(v)) loopDirections.set(v.routeId, (loopDirections.get(v.routeId) ?? 0) + 1);
  }

  for (const s of stops) {
    const label = hotspotLabel(s);
    if (!Array.isArray(s.point?.coordinates) || s.point.coordinates.length !== 2)
      problems.push(`hotspot "${label}" (${s.id}) has no point`);
    if (s.area && hotspotRing(s).length < 3)
      problems.push(`hotspot "${label}" (${s.id}) has a box with fewer than 3 corners`);
    if (s.kind === 'hintuan' && !s.area)
      warnings.push(
        `hintuan "${label}" has no box, so no line can pass it and no timeline will list it`,
      );
    if (s.line != null && s.kind !== 'hintuan')
      problems.push(
        `hotspot "${label}" (${s.id}) is a ${s.kind} with a line; a station is a hintuan`,
      );
    if (s.line != null) {
      if (!LINES.includes(s.line))
        problems.push(
          `hotspot "${label}" (${s.id}) is a station of "${s.line}", which is not a line`,
        );
      // A train's station is priced by the name the card shows (rail-fares.ts): one the table does not know has no fare.
      // The ferry's ride is free, so its stations need no table.
      else if (RAIL_LINES.includes(s.line) && stationIndex(s.line, label) < 0) {
        warnings.push(
          `station "${label}" is not in the ${s.line} fare table, so a ride to or from it shows no fare`,
        );
      }
    }
  }

  const linksOf = new Map();
  for (const l of links) {
    if (!directionById.has(l.directionId))
      problems.push(`a link names direction ${l.directionId}, which is not in the file`);
    if (!hotspotById.has(l.hotspotId))
      problems.push(`a link names hotspot ${l.hotspotId}, which is not in the file`);
    if (!linksOf.has(l.directionId)) linksOf.set(l.directionId, []);
    linksOf.get(l.directionId).push(l);
  }

  // A pass judged on the published line: sure beyond the half metre either way.
  const surelyNear = PASS_WITHIN_M - PUBLISHED_WITHIN_M;
  const surelyFar = PASS_WITHIN_M + PUBLISHED_WITHIN_M;
  const hintuans = stops
    .filter((s) => s.kind === 'hintuan' && s.area && hotspotRing(s).length >= 3)
    .map((s) => ({ s, ring: hotspotRing(s), bounds: passBounds(hotspotRing(s), surelyFar) }));

  // The orange stretches' boxes, as the app makes them from this file's hotspots (line-pass.ts).
  const boxes = passBoxes(stops);
  /** Each box with a bound that some directions go past the other way, with those that then stop at no box of its place. */
  const lostAt = new Map();
  /** The directions whose line file carries stretches the app will not take (by name, with the file). */
  const passOther = [];
  let unmapped = 0;
  const nameOf = (v) => `${v.route?.name ?? v.routeId} · ${v.name ?? v.id}`;
  for (const v of variants) {
    const name = nameOf(v);
    const loop = isLoop(v);
    // An app reading a shape before 6 does not know the busway's mode, and refuses the whole index.
    if (isBusway(v.route?.mode) && typeof file.schema === 'number' && file.schema < BUSWAY_SCHEMA)
      problems.push(
        `${name}: an EDSA Carousel route in a shape-${file.schema} file, which an app reading it would refuse whole`,
      );
    const head = hotspotById.get(v.route?.headHotspotId);
    const tail = hotspotById.get(v.route?.tailHotspotId);
    if (loop) {
      // A loop has neither end, one direction and a line that ends where it began (0021).
      // An app reading a shape before 5 refuses the whole index for the row.
      if (typeof file.schema === 'number' && file.schema < LOOP_SCHEMA)
        problems.push(
          `${name}: a loop in a shape-${file.schema} file, which an app reading it would refuse whole`,
        );
      if (v.route?.headHotspotId != null || v.route?.tailHotspotId != null)
        problems.push(`${name}: a loop with an end hotspot; a loop has neither head nor tail`);
      if (v.reversed || loopDirections.get(v.routeId) > 1)
        problems.push(`${name}: a loop has one direction, the way it was drawn`);
      const linkedPlaces = (linksOf.get(v.id) ?? []).filter((l) => hotspotById.has(l.hotspotId));
      if (linkedPlaces.length < 2)
        warnings.push(
          `${name}: a loop with ${linkedPlaces.length} place(s) linked; its trip needs at least 2 to start somewhere and go somewhere`,
        );
    } else {
      if (!head)
        problems.push(
          `${name}: its route's head hotspot ${v.route?.headHotspotId} is not in the file`,
        );
      if (!tail)
        problems.push(
          `${name}: its route's tail hotspot ${v.route?.tailHotspotId} is not in the file`,
        );
    }
    if (isFerry(v.route?.mode) && !FERRY_LINES.includes(v.route?.routeCode)) {
      problems.push(
        `${name}: a ferry route whose line ("${v.route?.routeCode ?? ''}") is not a ferry line, so it stops at no station`,
      );
    } else if (isRail(v.route?.mode) && !RAIL_LINES.includes(v.route?.routeCode)) {
      problems.push(
        `${name}: a train route whose line ("${v.route?.routeCode ?? ''}") is not a train line, so it stops at no station`,
      );
    } else if (isRail(v.route?.mode)) {
      // The whole ride is priced from end to end by the ends' names (rail-fares.ts).
      for (const end of [head, tail]) {
        if (end && stationIndex(v.route.routeCode, hotspotLabel(end)) < 0) {
          warnings.push(
            `${name}: ends at "${hotspotLabel(end)}", which is not in the ${v.route.routeCode} fare table, so its card shows no fare`,
          );
        }
      }
    }
    const line = v.shape?.coordinates;
    if (v.shape && (!Array.isArray(line) || line.length < 2))
      problems.push(`${name}: a line with fewer than 2 points`);
    if (!Array.isArray(line) || line.length < 2) {
      unmapped++;
      continue;
    }

    if (loop && !isClosedLine(line)) {
      problems.push(`${name}: a loop's line must end within ${LOOP_CLOSED_M} m of where it began`);
    }

    // The ends. A line may be drawn from the far end (the save panel allows
    // it, with a warning) and the app turns it round; that is a note.
    if (!loop && head && tail && head.point?.coordinates && tail.point?.coordinates) {
      const [from, to] = v.reversed ? [tail, head] : [head, tail];
      const start = line[0];
      const end = line[line.length - 1];
      const straight = [toHotspotM(start, from), toHotspotM(end, to)];
      const turned = [toHotspotM(start, to), toHotspotM(end, from)];
      if (straight.every((d) => d <= END_WITHIN_M)) {
        // as drawn
      } else if (turned.every((d) => d <= END_WITHIN_M)) {
        notes.push(`${name}: drawn from the far end; the app turns it round`);
      } else {
        if (straight[0] > END_WITHIN_M)
          warnings.push(
            `${name}: the line starts ${Math.round(straight[0])} m from ${hotspotLabel(from)}`,
          );
        if (straight[1] > END_WITHIN_M)
          warnings.push(
            `${name}: the line ends ${Math.round(straight[1])} m from ${hotspotLabel(to)}`,
          );
      }
    }

    // The links against the line, by the studio's own rule.
    const linked = new Map((linksOf.get(v.id) ?? []).map((l) => [l.hotspotId, l]));
    const reach = bboxOf(line);
    const ends = travelEndsOf(v, stops);
    // A trip card's rows leave out the route's own ends' places (timelineFor); a loop has none.
    const endPlaces = new Set(loop ? [] : [head, tail].filter(Boolean).map(placeKey));
    /** Whether the line passes the box within this reach, going the way it serves (boundIndex). */
    const stopsPassing = (s, ring, withinM) =>
      boundIndex(line, ring, s, firstNearIndex(line, ring, withinM), v.route ?? {}, ends) >= 0;
    const goesOtherWay = (s) =>
      `${name}: linked to "${hotspotLabel(s)}", whose box is ${s.bound}, but its line goes the other way past it, ` +
      'so the timeline lists a place it does not stop at; publish the box again to drop the link';
    // The places whose bounded box the line goes past the other way, unlinked, and that no other
    // box keeps for it: a place lost, unless it is one of the route's own ends'.
    const linkedPlaces = new Set(
      [...linked.keys()].flatMap((id) => {
        const s = hotspotById.get(id);
        return s && v.route && listedAlong(s, v.route) ? [placeKey(s)] : [];
      }),
    );
    const lost = new Map();
    /** The places it is owed a link at that it does not have. */
    const owed = new Set();
    for (const { s, ring, bounds } of hintuans) {
      const key = placeKey(s);
      if (!s.bound || !v.route || !servedBy(s, v.route) || linkedPlaces.has(key)) continue;
      if (endPlaces.has(key) || !bboxesOverlap(reach, bounds)) continue;
      if (firstNearIndex(line, ring, surelyNear) >= 0 && !stopsPassing(s, ring, surelyNear))
        lost.set(key, s);
    }
    for (const { s, ring, bounds } of hintuans) {
      // A hintuan this route does not stop at — a jeep's under a train's
      // track — is neither owed nor allowed a link.
      if (v.route && !servedBy(s, v.route)) {
        if (linked.has(s.id))
          warnings.push(
            `${name}: linked to "${hotspotLabel(s)}", which it does not stop at, so the timeline lists it wrongly`,
          );
        continue;
      }
      const overlaps = bboxesOverlap(reach, bounds);
      // Beside the line (ADR 0013), with the same half metre either way on its reach.
      const isBeside = (withinM, box = s) =>
        !!v.route && besideIndex(line, ring, box, stops, v.route, ends, withinM) >= 0;
      if (linked.has(s.id)) {
        const passes = overlaps && stopsPassing(s, ring, surelyFar);
        // Surely beside the line by the rule, the publish's own test of its place included (a
        // loop's terminal of the place counts): the app paints green and cuts a ride there only
        // from the stretch the line file brings, which the publish writes for each.
        const placePassed =
          !!v.route && placesPassed(line, stops, v.route, ends, surelyFar, s.id).has(placeKey(s));
        const isOwed = !passes && !placePassed && isBeside(BESIDE_WITHIN_M - PUBLISHED_WITHIN_M);
        const isHonoured = passes || isBeside(BESIDE_WITHIN_M + PUBLISHED_WITHIN_M);
        if (isOwed && v.pass !== undefined && !besideIdsOf(v).includes(s.id))
          problems.push(
            `${name}: linked to "${hotspotLabel(s)}", which it stops at beside its line, but lines/${v.id}.json has no beside stretch for it, ` +
              'so the app paints no green there and prices no ride to it',
          );
        // A row the line reaches that the app cuts no ride at: the half metre either way above is
        // for the studio's links, and a box 5.2 m from the published line is not passed. A problem
        // when the rule finds the box beside the line, so the publish owed it a stretch; otherwise
        // (on the left, at a sharp turn, a train's) no publish can mend it, and the owner's to look at.
        else if (
          isHonoured &&
          v.pass !== undefined &&
          !endPlaces.has(placeKey(s)) &&
          !appCutsAt(v, s, stops, hotspotById)
        ) {
          const uncut = `${name}: linked to "${hotspotLabel(s)}", but its published line passes no box of the place within ${PASS_WITHIN_M} m`;
          if (isBeside(BESIDE_WITHIN_M - PUBLISHED_WITHIN_M))
            problems.push(
              `${uncut}, and lines/${v.id}.json lists no beside stretch for the place, which it stops at beside its line, so the app prices no ride to it`,
            );
          else
            warnings.push(
              `${uncut} nor stops beside it by the rule, so the app prices no ride to it; move the box onto the line, or unlink it`,
            );
        }
        if (!isHonoured) {
          // Near enough but for the bound: it goes the other way.
          const anyWay = { ...s, bound: null };
          const isNear =
            (overlaps && stopsPassing(anyWay, ring, surelyFar)) ||
            isBeside(BESIDE_WITHIN_M + PUBLISHED_WITHIN_M, anyWay);
          warnings.push(
            isNear
              ? goesOtherWay(s)
              : `${name}: linked to "${hotspotLabel(s)}" but the line never comes within ${PASS_WITHIN_M} m of its box ` +
                  `(nearest ${Math.round(nearestM(line, ring))} m) nor runs beside it, so the timeline lists a place the line does not reach`,
          );
        }
      } else {
        const how =
          overlaps && stopsPassing(s, ring, surelyNear)
            ? 'passes'
            : isBeside(BESIDE_WITHIN_M - PUBLISHED_WITHIN_M)
              ? 'stops beside'
              : null;
        if (!how) continue;
        const skipped = lost.get(placeKey(s));
        owed.add(placeKey(s));
        warnings.push(
          skipped
            ? `${name}: no longer stops at "${hotspotLabel(s)}": it goes the other way past the place's ${skipped.bound} box, and is not linked to the box it ${how}; publish that box again`
            : `${name}: ${how} "${hotspotLabel(s)}" but is not linked to it, so the timeline leaves it out`,
        );
      }
    }
    for (const [key, s] of lost)
      if (!owed.has(key)) lostAt.set(s, [...(lostAt.get(s) ?? []), name]);
    for (const l of linked.values()) {
      const s = hotspotById.get(l.hotspotId);
      if (!s || s.kind !== 'terminal') continue;
      const ring = hotspotRing(s);
      // Off a loop a terminal's links are an editor's ticks, which no bound takes away.
      const isNear = loop && firstNearIndex(line, ring, surelyFar) >= 0;
      if (isNear && !stopsPassing(s, ring, surelyFar)) warnings.push(goesOtherWay(s));
      const far =
        ring.length >= 3
          ? firstNearIndex(line, ring, END_WITHIN_M) < 0
          : Math.min(...line.map((p) => haversine(p, s.point.coordinates))) > END_WITHIN_M;
      if (far)
        warnings.push(
          `${name}: linked to the terminal "${hotspotLabel(s)}" but the line stays more than ${END_WITHIN_M} m from it`,
        );
    }

    // The orange stretches its line file carries, if any (readPublished), as the app would read them.
    if (v.pass !== undefined || v.passKey !== undefined) {
      // Its beside stretches as the file brings them: the publish judged them on the full line.
      const beside = besideOfFile(v, hotspotById);
      for (const b of beside) {
        const slice = sliceLine(line, b.from, b.to);
        const reach = BESIDE_WITHIN_M + PUBLISHED_WITHIN_M;
        const isFar = b.stretch.some((p) => distanceToRingM(p, hotspotRing(b.hotspot)) > reach);
        if (!sameStretches([b.stretch], [slice]) || isFar)
          problems.push(
            `${name}: the beside stretch for "${hotspotLabel(b.hotspot)}" in lines/${v.id}.json is not the line from ${b.from.toFixed(1)} m to ${b.to.toFixed(1)} m within ${BESIDE_WITHIN_M} m of its box, ` +
              'and the app would paint and cut a ride there as it is',
          );
      }
      const own = linePass(v, boxes, beside);
      if (typeof v.passKey !== 'string' || !readablePass(v.pass) || v.passKey !== own.passKey)
        passOther.push(`${name} (lines/${v.id}.json)`);
      else if (!sameStretches(v.pass, own.pass)) {
        problems.push(
          `${name}: the orange stretches in lines/${v.id}.json are not the ones its line and this file's hintuans make, ` +
            'and the app would paint them as they are',
        );
      }
    }
  }
  for (const [s, names] of lostAt)
    notes.push(
      `"${hotspotLabel(s)}": ${names.length} direction(s) go the other way past its ${s.bound} box and stop at no other box of it: ${names.join('; ')}`,
    );
  const found = boundFindings(variants, stops, nameOf);
  warnings.push(...found.warnings, ...entryPointWarnings(stops));
  notes.push(...found.notes);
  if (unmapped) notes.push(`${unmapped} direction(s) not mapped yet`);
  // Notes, not problems: the map draws a missing side as +1, and an index written by a publish
  // from before lane sides, as a scheduled run on older code is, has none.
  notes.push(...laneSideNotes(variants));
  if (passOther.length && file.schema === MAP_FILE_SCHEMA) {
    warnings.push(
      `${passOther.length} line file(s) carry orange stretches worked out against other hintuans than this index's, or unreadable, ` +
        `so every phone that lights them works them out itself: ${passOther.join('; ')}. ` +
        `The publish writes them against this very index: ${FOR_THE_PUBLISH}`,
    );
  } else if (passOther.length) {
    notes.push(
      `${passOther.length} line file(s) carry orange stretches worked out against other hintuans than this file's, or unreadable: the app works those out itself`,
    );
  }

  return {
    problems,
    warnings,
    notes,
    counts: { directions: variants.length, hotspots: stops.length, links: links.length },
  };
}

/**
 * The report as Markdown, for the run's summary page and the issue the
 * workflow keeps. The warnings the studio can answer under one heading, and
 * the one the publish must (FOR_THE_PUBLISH) under its own: under "worth a
 * look in the studio" it said "not the studio" (review of T, 2026-10-06).
 */
export function markdownReport(file, result) {
  const { problems, warnings, notes, counts } = result;
  const published = file?.publishedAt ?? file?.published_at;
  const when = typeof published === 'string' ? ` published ${published}` : '';
  const lines = [
    `### The map data${when}: ${counts.directions} direction(s), ${counts.hotspots} hotspot(s), ${counts.links} link(s)`,
    '',
  ];
  if (problems.length) {
    lines.push(
      `**${problems.length} problem(s), so this map was not published:**`,
      '',
      ...problems.map((p) => `- ${p}`),
      '',
    );
  }
  const forThePublish = warnings.filter((w) => w.endsWith(FOR_THE_PUBLISH));
  const forTheStudio = warnings.filter((w) => !w.endsWith(FOR_THE_PUBLISH));
  if (forTheStudio.length) {
    lines.push(
      `**${forTheStudio.length} thing(s) worth a look in the studio:**`,
      '',
      ...forTheStudio.map((w) => `- ${w}`),
      '',
    );
  }
  if (forThePublish.length) {
    lines.push(
      `**${forThePublish.length} thing(s) worth a look in the publish:**`,
      '',
      ...forThePublish.map((w) => `- ${w}`),
      '',
    );
  }
  if (!problems.length && !warnings.length)
    lines.push('Nothing to report: every link, line and end agrees.', '');
  if (notes.length) lines.push(...notes.map((n) => `_${n}_`), '');
  return lines.join('\n');
}

/** Fields only contributor data has (contribute/08): never in a published file. */
export const CONTRIBUTOR_FIELDS = ['contribution_id', 'contributor_id', 'hinto'];

/** Where in `value` a contributor-only field is, as paths; none when clean. */
export function contributorFieldsIn(value, at = '') {
  if (Array.isArray(value)) return value.flatMap((v, i) => contributorFieldsIn(v, `${at}[${i}]`));
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => [
    ...(CONTRIBUTOR_FIELDS.includes(k) ? [`${at}.${k}`] : []),
    ...contributorFieldsIn(v, `${at}.${k}`),
  ]);
}

/**
 * An older index's stops, each told the bound the newest index beside it gives
 * its box. Only the newest carries bounds, and the line files both read were
 * written by them: judged without, a link left on a box bound the other way
 * looks like a beside stretch the publish forgot, a problem, where it is the
 * warning the newest index gives.
 */
function withBoundsBeside(path, { schema, stops }) {
  const newest = join(dirname(path), `index.v${MAP_FILE_SCHEMA}.json`);
  if (schema >= MAP_FILE_SCHEMA || !Array.isArray(stops) || !existsSync(newest)) return stops;
  const rows = JSON.parse(readFileSync(newest, 'utf8')).stops ?? [];
  const boundOf = new Map(rows.filter((s) => s.bound).map((s) => [s.id, s.bound]));
  return stops.map((s) => (boundOf.has(s.id) ? { ...s, bound: boundOf.get(s.id) } : s));
}

/**
 * The published map with every line in full: an index's directions each take
 * their line from lines/<id>.json beside it; a schema 1 file has them already.
 * Returns the problems met on the way, which checkMapData adds to its own.
 */
export function readPublished(path) {
  const file = JSON.parse(readFileSync(path, 'utf8'));
  if (![2, 3, 4, 5, 6].includes(file.schema)) return { file, problems: [] };
  const problems = [];
  for (const where of contributorFieldsIn(file).slice(0, 5))
    problems.push(`contributor data in a published file: ${where}`);
  // Read as the app reads it (src/features/routes/published/index-schema.ts):
  // a row the reader would refuse is a problem, so the map is not published.
  const read = indexSchema.safeParse(file);
  if (!read.success) {
    for (const issue of read.error.issues.slice(0, 5)) {
      problems.push(`not an index the app reads: ${issue.path.join('.')} ${issue.message}`);
    }
  }
  const variants = (file.variants ?? []).map(({ overview, ...v }) => {
    if (!overview) return { ...v, shape: null };
    const linePath = join(dirname(path), 'lines', `${v.id}.json`);
    if (!existsSync(linePath)) {
      problems.push(`${v.direction_name ?? v.id}: its line file is missing (lines/${v.id}.json)`);
      return { ...v, shape: overview };
    }
    const line = JSON.parse(readFileSync(linePath, 'utf8'));
    for (const where of contributorFieldsIn(line).slice(0, 5))
      problems.push(`contributor data in lines/${v.id}.json: ${where}`);
    if (line.id !== v.id || line.shape?.type !== 'LineString') {
      problems.push(`${v.direction_name ?? v.id}: lines/${v.id}.json is not this direction's line`);
      return { ...v, shape: overview };
    }
    // The trip card prices the ride from the index's length: it must be its line's.
    if (
      typeof v.metres !== 'number' ||
      Math.abs(v.metres - lineLength(line.shape.coordinates)) > 0.05
    ) {
      problems.push(
        `${v.direction_name ?? v.id}: the index says ${v.metres} m, its line is ${lineLength(line.shape.coordinates).toFixed(2)} m`,
      );
    }
    // Its orange stretches, when the file carries them: checked by checkMapData.
    const pass =
      'pass' in line || 'passKey' in line ? { pass: line.pass, passKey: line.passKey } : {};
    if ('beside' in line) pass.beside = line.beside;
    return { ...v, shape: line.shape, ...pass };
  });
  // Handed back in the app's shape (asModel): directions and hotspots, the
  // glossary's names, the stretches a line file brought riding along.
  const stops = withBoundsBeside(path, file);
  return { file: asModel({ ...file, variants, stops }), problems };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const mdAt = args.indexOf('--markdown');
  const mdPath = mdAt >= 0 ? args[mdAt + 1] : null;
  const path =
    args.filter((a, i) => a !== '--markdown' && !(mdAt >= 0 && i === mdAt + 1))[0] ??
    'public/data/index.v6.json';
  let file;
  let reading = [];
  try {
    ({ file, problems: reading } = readPublished(path));
  } catch (e) {
    console.error(`FAIL  could not read ${path}: ${e.message}`);
    process.exit(1);
  }
  const result = checkMapData(file);
  result.problems.unshift(...reading);
  if (basename(path) === basename(MAP_FILE_URL)) {
    const fares = join(dirname(path), basename(FARE_FILE_URL));
    result.problems.push(...fareFileProblems(fares));
  }
  const md = markdownReport(file, result);
  if (mdPath) writeFileSync(mdPath, md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  for (const p of result.problems) console.log(`FAIL  ${p}`);
  for (const w of result.warnings) console.log(`WARN  ${w}`);
  for (const n of result.notes) console.log(`      ${n}`);
  const { counts } = result;
  console.log(
    `\n${path}: ${counts.directions} direction(s), ${counts.hotspots} hotspot(s), ${counts.links} link(s); ` +
      `${result.problems.length} problem(s), ${result.warnings.length} warning(s)`,
  );
  process.exit(result.problems.length ? 1 : 0);
}
