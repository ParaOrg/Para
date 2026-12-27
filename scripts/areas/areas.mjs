// Turns the administrative boundaries build.sh exported from the Philippines extract (one GeoJSON
// feature per line, from `osmium export`) into the area files area search reads: an index of
// every city, municipality and barangay whose label point is in the panning box, and one
// simplified outline per area (scripts/areas/README.md). Nothing here reaches the network: the
// same features always give the same files, byte for byte.
//
// Usage: node --experimental-strip-types scripts/areas/areas.mjs <boundaries.geojsonseq> <extract timestamp> <out dir>
import { createReadStream, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

import { foldName, osmIdOf } from '../landmarks/landmarks.mjs';
import { readPanningBox } from '../tiles/area.mjs';
import { areaIndexProblems, areaIndexText, areaOutlineText } from './area-file.mjs';
import { bboxOf, isInMultiPolygon, wantedLabelPointOf } from './area-geometry.mjs';
import { areaKindOf, cityOrMunicipality, isInBox, toleranceFor } from './area-select.mjs';
import { hasCrossingEdges, simplifyMultiPolygon } from './simplify.mjs';

/** Coordinates are rounded to 5 decimals, about 1.1 m: OSM's own boundaries are no finer. */
const DECIMALS = 5;
const SCALE = 10 ** DECIMALS;
/** osmium may start each record with RS (RFC 8142). */
const RECORD_SEPARATOR = '\u001e';

const round = (value) => Math.round(value * SCALE) / SCALE;
/** A bbox rounded outwards, so the rounded box still holds the whole outline. */
const roundOut = ([west, south, east, north]) => [
  Math.floor(west * SCALE) / SCALE,
  Math.floor(south * SCALE) / SCALE,
  Math.ceil(east * SCALE) / SCALE,
  Math.ceil(north * SCALE) / SCALE,
];

/** Every city, municipality and barangay in the export, with its outline as exported. */
async function readAreas(path) {
  const areas = [];
  const lines = createInterface({ input: createReadStream(path) });
  for await (const line of lines) {
    if (!line.trim()) continue;
    const feature = JSON.parse(line.startsWith(RECORD_SEPARATOR) ? line.slice(1) : line);
    const { geometry, properties: tags } = feature;
    const kind = areaKindOf(tags);
    if (!kind || !geometry.type.endsWith('Polygon')) continue;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const id = osmIdOf(feature.id);
    areas.push({ id, name: tags.name.trim(), kind, tags, polygons, bbox: bboxOf(polygons) });
  }
  return areas;
}

/** The city or municipality holding a barangay's label point, by containment, or undefined. */
function parentOf(barangay, cities) {
  const [lng, lat] = barangay.label;
  return cities.find(
    ({ bbox, polygons }) =>
      lng >= bbox[0] &&
      lng <= bbox[2] &&
      lat >= bbox[1] &&
      lat <= bbox[3] &&
      isInMultiPolygon(barangay.label, polygons),
  );
}

async function main([inputPath, extractAt, outDir]) {
  if (!inputPath || !extractAt || !outDir) {
    throw new Error('Usage: areas.mjs <boundaries.geojsonseq> <extract timestamp> <out dir>');
  }
  const box = readPanningBox();
  const all = await readAreas(inputPath);
  for (const area of all) area.label = wantedLabelPointOf(area.polygons, (p) => isInBox(p, box));
  const inBox = all.filter((area) => area.label);
  const cities = inBox.filter((area) => area.kind !== 'barangay');
  const untyped = cities.filter((area) => !cityOrMunicipality(area.tags));
  console.error(`OSM does not say city or municipality for: ${untyped.map((a) => a.name)}`);

  // A barangay whose town is not in the box (its label point is past the edge) is left out with
  // it: the camera could not be fitted to either, and the index never names an absent parent.
  let [tagged, agreeing] = [0, 0];
  const barangays = inBox.filter(({ kind }) => kind === 'barangay');
  for (const area of barangays) {
    const parent = parentOf(area, cities);
    area.parent = parent?.id;
    const isIn =
      area.tags['is_in:city'] ?? area.tags['is_in:town'] ?? area.tags['is_in:municipality'];
    if (isIn && parent) {
      tagged++;
      if (foldName(isIn).includes(foldName(parent.name))) agreeing++;
    }
  }
  const areas = [...cities, ...barangays.filter((area) => area.parent)];
  console.error(`${areas.length} of ${all.length} areas are in the box, with their town.`);
  console.error(
    `${barangays.length - areas.length + cities.length} barangays left out with their town.`,
  );
  console.error(`is_in tags agree with containment for ${agreeing} of ${tagged} that carry one.`);

  mkdirSync(outDir, { recursive: true });
  for (const name of readdirSync(outDir))
    if (/^[rw]\d+\.json$/.test(name)) rmSync(join(outDir, name));
  const touching = [];
  for (const area of areas) {
    const { coordinates } = simplifyMultiPolygon(area.polygons, toleranceFor(area.bbox), DECIMALS);
    if (hasCrossingEdges(coordinates)) touching.push(`${area.name} (${area.id})`);
    writeFileSync(join(outDir, `${area.id}.json`), areaOutlineText({ ...area, coordinates }));
  }
  console.error(`Edges touch even unsimplified, as OSM draws them, in: ${touching.join(', ')}`);

  const sorted = [...areas].sort(
    (a, b) =>
      a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const rows = sorted.map(({ id, name, kind, parent, bbox, label }) => ({
    ...{ id, name, kind, parent },
    ...{ bbox: roundOut(bbox), label: label.map(round) },
  }));
  const text = areaIndexText({ extractAt, areas: rows });
  const problems = areaIndexProblems(text);
  if (problems.length > 0) throw new Error(`The area index is not sound:\n${problems.join('\n')}`);
  writeFileSync(join(outDir, 'index.json'), text);
  console.error(`Wrote ${rows.length} areas to ${outDir}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
