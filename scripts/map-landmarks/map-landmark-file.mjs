// The map's landmarks file (public/data/map-landmarks.v1.json): the big places the map names at
// city zoom (map-landmark-pick.mjs). Small on purpose, unlike place search's landmark file: the
// map reads it whole as it opens. map-landmarks.mjs writes it; the unit checks read it back.
//
// The same header as the landmark file (licence and credit first), then one landmark per line,
// [OSM id, kind, lng, lat, first zoom, hectares, name], so a monthly rebuild reads as a diff of
// the places changed.
import { LANDMARK_SOURCE } from '../landmarks/landmark-file.mjs';

import { MAP_LANDMARK_KINDS } from './map-landmark-pick.mjs';

export const MAP_LANDMARK_FILE_SCHEMA = 1;
export const MAP_LANDMARK_FILE_PATH = 'public/data/map-landmarks.v1.json';
/** About 22 kB when first measured; past this a rule has gone wrong. */
export const MAP_LANDMARK_FILE_MAX_BYTES = 64 * 1024;
/** Fewer than this many of a kind means the extract or the filter broke. */
export const FEWEST_OF_KIND = {
  airport: 1,
  'airport-terminal': 3,
  mall: 20,
  university: 20,
  hospital: 10,
  park: 10,
};
const FIRST_ZOOMS = [11, 12, 13];
const LICENSE = 'ODbL-1.0';
const ATTRIBUTION = '© OpenStreetMap contributors';
const LICENSE_NOTE =
  'Derived from OpenStreetMap data, which is available under the Open Database License ' +
  '(https://opendatacommons.org/licenses/odbl/1-0/). Keep the attribution with any copy or ' +
  'anything made from it. Built by scripts/landmarks/build.sh.';

/** The file's text: the header fields, then one landmark per line. */
export function mapLandmarkFileText({ extractAt, landmarks }) {
  const header = {
    schema: MAP_LANDMARK_FILE_SCHEMA,
    license: LICENSE,
    attribution: ATTRIBUTION,
    license_note: LICENSE_NOTE,
    source: LANDMARK_SOURCE,
    extract_at: extractAt,
    kinds: MAP_LANDMARK_KINDS,
  };
  const headerLines = Object.entries(header).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`,
  );
  const rows = landmarks.map(({ id, kind, point, fromZoom, areaHa, name }) =>
    JSON.stringify([id, kind, point[0], point[1], fromZoom, areaHa, name]),
  );
  return `{\n${headerLines.join('\n')}\n  "landmarks": [\n    ${rows.join(',\n    ')}\n  ]\n}\n`;
}

const isRow = (row) =>
  Array.isArray(row) &&
  row.length === 7 &&
  /^[nwr]\d+$/.test(row[0]) &&
  MAP_LANDMARK_KINDS.includes(row[1]) &&
  Number.isFinite(row[2]) &&
  Number.isFinite(row[3]) &&
  FIRST_ZOOMS.includes(row[4]) &&
  Number.isFinite(row[5]) &&
  row[5] >= 0 &&
  typeof row[6] === 'string' &&
  row[6].trim() !== '';

/** What is wrong with the file's text, one sentence each; none when it is sound. */
export function mapLandmarkFileProblems(text) {
  const problems = [];
  if (text.length > MAP_LANDMARK_FILE_MAX_BYTES)
    problems.push(`${text.length} bytes is over the ${MAP_LANDMARK_FILE_MAX_BYTES} it may be.`);
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return [...problems, 'It is not JSON.'];
  }
  if (file.schema !== MAP_LANDMARK_FILE_SCHEMA)
    problems.push(`Its schema is not ${MAP_LANDMARK_FILE_SCHEMA}.`);
  if (file.license !== LICENSE) problems.push(`Its licence is not ${LICENSE}.`);
  if (file.attribution !== ATTRIBUTION) problems.push(`Its attribution is not ${ATTRIBUTION}.`);
  if (!Array.isArray(file.landmarks)) return [...problems, 'It holds no list of landmarks.'];
  const bad = file.landmarks.filter((row) => !isRow(row)).length;
  if (bad > 0)
    problems.push(`${bad} landmarks are not [OSM id, kind, lng, lat, zoom, hectares, name].`);
  const ids = file.landmarks.map((row) => row?.[0]);
  if (new Set(ids).size !== ids.length) problems.push('An OSM id is listed twice.');
  for (const kind of MAP_LANDMARK_KINDS) {
    const count = file.landmarks.filter((row) => row?.[1] === kind).length;
    if (count < FEWEST_OF_KIND[kind])
      problems.push(`${count} of kind ${kind} is fewer than the ${FEWEST_OF_KIND[kind]} expected.`);
  }
  return problems;
}

/** Each kind's count, and each first zoom's, as the refresh PR's table: before, after, change. */
export function mapLandmarkCountsTable(beforeText, afterText) {
  const rowsOf = (text) => (text ? (JSON.parse(text).landmarks ?? []) : []);
  const [before, after] = [rowsOf(beforeText), rowsOf(afterText)];
  const line = (label, test) => {
    const [a, b] = [before.filter(test).length, after.filter(test).length];
    return `| ${label} | ${a} | ${b} | ${b - a >= 0 ? '+' : ''}${b - a} |`;
  };
  return [
    '| Map landmarks | Before | After | Change |',
    '| --- | ---: | ---: | ---: |',
    ...MAP_LANDMARK_KINDS.map((kind) => line(kind, (row) => row[1] === kind)),
    ...FIRST_ZOOMS.map((zoom) => line(`from z${zoom}`, (row) => row[4] === zoom)),
    line('**All**', () => true),
  ].join('\n');
}
