// The area files' shape, written and checked in one place: areas.mjs writes them, and
// areaIndexProblems reads the index back. The format is described in scripts/areas/README.md.
//
// JSON has no comments, so the index's header is its first fields, as in the landmark file
// (scripts/landmarks/landmark-file.mjs): the shape, the licence, the credit a reuser has to keep,
// where the data came from and when. Then one area per line, so a monthly rebuild reads as a diff
// of the areas that changed. Each outline file carries the credit too.

export const AREA_FILE_SCHEMA = 1;
export const AREA_DIRECTORY = 'public/data/areas/v1';
/** What a commuter can search for: a city or municipality, or a barangay. */
export const AREA_KINDS = ['city', 'municipality', 'barangay'];
/**
 * Where the Philippines extract came from: the origin scripts/osm-mirror/fetch-extract.sh names
 * in EXTRACT_SOURCE, Geofabrik when none is named.
 */
export const AREA_SOURCE =
  process.env.EXTRACT_SOURCE ||
  'https://download.geofabrik.de/asia/philippines/philippines-latest.osm.pbf';
const LICENSE = 'ODbL-1.0';
const ATTRIBUTION = '© OpenStreetMap contributors';
const LICENSE_NOTE =
  'Derived from OpenStreetMap data, which is available under the Open Database License ' +
  '(https://opendatacommons.org/licenses/odbl/1-0/). Keep the attribution with any copy or ' +
  'anything made from it. Built by scripts/areas/build.sh.';
/** Fewer than this many of a kind means the extract or the filter broke. */
const FEWEST_OF_A_KIND = 5;

/** The index's text: the header fields, then one area per line. */
export function areaIndexText({ extractAt, areas }) {
  const header = {
    schema: AREA_FILE_SCHEMA,
    license: LICENSE,
    attribution: ATTRIBUTION,
    license_note: LICENSE_NOTE,
    source: AREA_SOURCE,
    extract_at: extractAt,
    kinds: AREA_KINDS,
  };
  const headerLines = Object.entries(header).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`,
  );
  const rows = areas.map(({ id, name, kind, parent, bbox, label }) =>
    JSON.stringify({ id, name, kind, ...(parent ? { parent } : {}), bbox, label }),
  );
  return `{\n${headerLines.join('\n')}\n  "areas": [\n    ${rows.join(',\n    ')}\n  ]\n}\n`;
}

/** One area's outline file: a GeoJSON Feature the map can draw as it is, on one line. */
export function areaOutlineText({ id, name, kind, coordinates }) {
  return `${JSON.stringify({
    type: 'Feature',
    id,
    properties: { name, kind, attribution: ATTRIBUTION },
    geometry: { type: 'MultiPolygon', coordinates },
  })}\n`;
}

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isLngLat = (point) =>
  Array.isArray(point) &&
  point.length === 2 &&
  point.every((value) => typeof value === 'number' && Number.isFinite(value)) &&
  Math.abs(point[0]) <= 180 &&
  Math.abs(point[1]) <= 90;
const isBbox = (bbox) =>
  Array.isArray(bbox) &&
  bbox.length === 4 &&
  isLngLat(bbox.slice(0, 2)) &&
  isLngLat(bbox.slice(2)) &&
  bbox[0] <= bbox[2] &&
  bbox[1] <= bbox[3];

/** What is wrong with an area index's text, as sentences; empty when it is sound. */
export function areaIndexProblems(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch (error) {
    return [`The index is not JSON: ${error.message}`];
  }
  const problems = [];
  if (file.schema !== AREA_FILE_SCHEMA) problems.push(`schema is ${file.schema}.`);
  if (file.license !== LICENSE) problems.push(`license is ${file.license}, not ${LICENSE}.`);
  if (file.attribution !== ATTRIBUTION) problems.push(`attribution is not "${ATTRIBUTION}".`);
  if (!isText(file.license_note) || !isText(file.source))
    problems.push('No licence note or source.');
  if (Number.isNaN(Date.parse(file.extract_at))) problems.push('extract_at is not a timestamp.');
  if (!Array.isArray(file.areas)) return [...problems, 'areas is not a list.'];

  const ids = new Set(file.areas.map((area) => area?.id));
  const counts = new Map(AREA_KINDS.map((kind) => [kind, 0]));
  file.areas.forEach((area, i) => {
    const where = `Area ${i} (${area?.id ?? 'no id'})`;
    if (!/^[rw]\d+$/.test(area?.id ?? ''))
      problems.push(`${where}: the id is not an OSM relation or way.`);
    if (!isText(area?.name)) problems.push(`${where}: no name.`);
    if (!counts.has(area?.kind)) problems.push(`${where}: unknown kind ${area?.kind}.`);
    else counts.set(area.kind, counts.get(area.kind) + 1);
    if (area?.parent !== undefined && (area.kind !== 'barangay' || !ids.has(area.parent))) {
      problems.push(`${where}: the parent is not a city or municipality in the index.`);
    }
    if (!isBbox(area?.bbox)) problems.push(`${where}: the bbox is not [west, south, east, north].`);
    if (!isLngLat(area?.label)) problems.push(`${where}: the label is not [lng, lat].`);
  });
  if (ids.size !== file.areas.length) problems.push('An id is repeated.');
  for (const [kind, count] of counts) {
    if (count < FEWEST_OF_A_KIND) problems.push(`Only ${count} areas of kind ${kind}.`);
  }
  return problems;
}
