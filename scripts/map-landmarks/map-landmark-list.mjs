// The map's landmarks from the extract's features (build.sh exports them with osmium): each
// picked by its kind's rule (map-landmark-pick.mjs), kept once, and the airport's terminals by
// their number. Pure, so the same features always give the same list.
import { foldName, osmIdOf, pointOf } from '../landmarks/landmarks.mjs';

import {
  AIRPORT_NAMES,
  AIRPORT_TERMINAL_ZOOM,
  MAP_LANDMARK_KINDS,
  PROMOTE,
  areaHa,
  fromZoomOf,
  isInside,
  mapLandmarkKind,
  metresBetween,
  terminalNumberOf,
} from './map-landmark-pick.mjs';

/** One name kept once within this distance: the largest (UP Diliman is mapped twice). */
const SAME_NAME_M = 2000;
/** How far from its airport's point a terminal may be. */
const AIRPORT_TERMINAL_WITHIN_M = 4000;

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
const isInBox = (box, [lng, lat]) =>
  lng >= box.west && lng <= box.east && lat >= box.south && lat <= box.north;
const largestFirst = (a, b) => b.areaHa - a.areaHa || a.id.localeCompare(b.id);

/** Every feature a kind is drawn for, once per OSM id: osmium may export a closed way twice, as its area and its line, and the area wins. */
function candidatesOf(features, box) {
  const byId = new Map();
  for (const { id: featureId, geometry, properties: tags } of features) {
    const kind = geometry && mapLandmarkKind(tags ?? {});
    if (!kind) continue;
    const point = pointOf(geometry);
    if (!isInBox(box, point)) continue;
    const id = osmIdOf(String(featureId));
    const candidate = {
      id,
      kind,
      name: (kind === 'airport' ? AIRPORT_NAMES[tags.iata] : tags.name).trim(),
      point,
      geometry,
      areaHa: areaHa(geometry),
      isKnown: Boolean(tags.wikidata),
      isCollege: tags.amenity === 'college',
    };
    const before = byId.get(id);
    if (!before || candidate.areaHa > before.areaHa) byId.set(id, candidate);
  }
  return [...byId.values()];
}

/**
 * The airport's terminals, one per number within reach of an airport drawn, the largest part of
 * each (Terminal 2's wings are mapped apart), named after their airport: `NAIA Terminal 2`.
 */
function airportTerminals(candidates, airports) {
  const byNumber = new Map();
  for (const terminal of candidates.filter(({ kind }) => kind === 'airport-terminal')) {
    const number = terminalNumberOf(terminal.name);
    const airport = airports.find(
      ({ point }) => metresBetween(point, terminal.point) <= AIRPORT_TERMINAL_WITHIN_M,
    );
    if (!number || !airport) continue;
    const key = `${airport.id} ${number}`;
    const before = byNumber.get(key);
    if (!before || largestFirst(terminal, before) < 0)
      byNumber.set(key, {
        ...terminal,
        name: `${airport.name} Terminal ${number}`,
        fromZoom: AIRPORT_TERMINAL_ZOOM,
      });
  }
  return [...byNumber.values()];
}

/**
 * The landmarks in the box, largest first while picking: a place too small for its kind's rule
 * is left out, a name of its kind already kept within SAME_NAME_M is the same place, and a place
 * inside a kept one of its kind is part of it (Loyola Schools in the Ateneo; a promoted place
 * never is). Then sorted by kind and
 * name, so a monthly rebuild reads as a diff of the places that changed.
 */
export function mapLandmarksFrom(features, box) {
  const candidates = candidatesOf(features, box).sort(largestFirst);
  const kept = [];
  for (const candidate of candidates) {
    if (candidate.kind === 'airport-terminal') continue;
    const fromZoom = fromZoomOf(candidate);
    if (fromZoom === null) continue;
    const isRepeat = kept.some(
      (other) =>
        other.kind === candidate.kind &&
        foldName(other.name) === foldName(candidate.name) &&
        metresBetween(other.point, candidate.point) <= SAME_NAME_M,
    );
    // A promoted place is one OSM maps inside a bigger outline (Glorietta in Ayala Center) and is named on purpose.
    const isPart =
      !PROMOTE[candidate.id] &&
      kept.some(
        (other) => other.kind === candidate.kind && isInside(candidate.point, other.geometry),
      );
    if (!isRepeat && !isPart) kept.push({ ...candidate, fromZoom });
  }
  const airports = kept.filter(({ kind }) => kind === 'airport');
  const order = (kind) => MAP_LANDMARK_KINDS.indexOf(kind);
  return [...kept, ...airportTerminals(candidates, airports)]
    .map(({ id, kind, name, point, fromZoom, areaHa: ha }) => ({
      id,
      kind,
      point: [round(point[0], 5), round(point[1], 5)],
      fromZoom,
      areaHa: round(ha, 1),
      name,
    }))
    .sort(
      (a, b) =>
        order(a.kind) - order(b.kind) ||
        foldName(a.name).localeCompare(foldName(b.name)) ||
        a.id.localeCompare(b.id),
    );
}
