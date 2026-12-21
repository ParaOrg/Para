// Builds the map's landmarks file (map-landmark-file.mjs) from the extract's features, which
// build.sh exports with osmium, and fails on a file not to trust. With --compare, prints the
// counts before and after, for the monthly refresh's pull request.
//
//   node --experimental-strip-types scripts/map-landmarks/map-landmarks.mjs --filter
//   node --experimental-strip-types scripts/map-landmarks/map-landmarks.mjs <features.geojsonseq> <extract timestamp> <out.json>
//   node --experimental-strip-types scripts/map-landmarks/map-landmarks.mjs --compare <before.json> <after.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { readPanningBox } from '../tiles/area.mjs';
import {
  mapLandmarkCountsTable,
  mapLandmarkFileProblems,
  mapLandmarkFileText,
} from './map-landmark-file.mjs';
import { mapLandmarksFrom } from './map-landmark-list.mjs';
import { MAP_LANDMARK_FILTER, PROMOTE } from './map-landmark-pick.mjs';

const RECORD_SEPARATOR = '\u001e';
const [first, second, third] = process.argv.slice(2);

if (first === '--filter') {
  console.log(MAP_LANDMARK_FILTER.join(' '));
} else if (first === '--compare') {
  const read = (path) => (path && existsSync(path) ? readFileSync(path, 'utf8') : '');
  console.log(mapLandmarkCountsTable(read(second), read(third)));
} else if (first && second && third) {
  const features = readFileSync(first, 'utf8')
    .split('\n')
    .map((line) => (line.startsWith(RECORD_SEPARATOR) ? line.slice(1) : line).trim())
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line));
  const landmarks = mapLandmarksFrom(features, readPanningBox());
  const text = mapLandmarkFileText({ extractAt: second, landmarks });
  const problems = mapLandmarkFileProblems(text);
  for (const problem of problems) console.error(`${third}: ${problem}`);
  if (problems.length > 0) process.exit(1);
  writeFileSync(third, text);
  // A promoted place OSM no longer has, or no longer in the box: the list wants a look.
  for (const id of Object.keys(PROMOTE))
    if (!landmarks.some((landmark) => landmark.id === id))
      console.error(`${third}: the promoted ${id} is not in the extract any more.`);
  const count = (zoom) => landmarks.filter((landmark) => landmark.fromZoom === zoom).length;
  console.error(
    `Wrote ${landmarks.length} map landmarks to ${third}: from z11 ${count(11)}, z12 ${count(12)}, ` +
      `z13 ${count(13)}; ${Math.round(text.length / 1024)} kB.`,
  );
} else {
  console.error(
    'Usage: node --experimental-strip-types scripts/map-landmarks/map-landmarks.mjs <features.geojsonseq> <extract timestamp> <out.json>',
  );
  process.exit(2);
}
