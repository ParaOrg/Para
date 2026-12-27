// Place search's street files (studio search, step 3: "All named streets"): every named street
// OpenStreetMap has in the map's panning box, one per city, with its city and barangay, in small
// files a search reads only as its query needs them (street-file.mjs). build.sh hands it the
// named highway ways it filtered from the extract, one GeoJSON feature per line (osmium export).
// The studio's search and the public map's read them; neither names the stores' files
// (scripts/checks/build/strings.mjs). The data is ODbL: each file carries the licence's credit.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs \
//     scripts/search/streets.mjs <named-highways.geojsonseq> <extract timestamp> [out dir]

import { createReadStream, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { streetFilesProblems, streetSizeLines } from './street-check.mjs';
import { STREET_DIRECTORY, keysOfStreet, streetFiles } from './street-file.mjs';
import { placeFinder, readAreas } from './street-places.mjs';
import { otherNamesOf, positionsOf, roadSizeOf, streetsOf } from './street-ways.mjs';

/** osmium may start each record with RS (RFC 8142). */
const RECORD_SEPARATOR = '\u001e';

/** The street ways among the exported features: named, a road, with a line. */
async function readWays(path) {
  const ways = [];
  const lines = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
  for await (const raw of lines) {
    const line = raw.startsWith(RECORD_SEPARATOR) ? raw.slice(1) : raw;
    if (line.trim() === '') continue;
    const { id, properties: tags, geometry } = JSON.parse(line);
    const roadSize = roadSizeOf(tags);
    const positions = geometry ? positionsOf(geometry) : [];
    if (roadSize === null || positions.length < 2 || !id?.startsWith('w')) continue;
    ways.push({
      id,
      name: tags.name.trim(),
      otherNames: otherNamesOf(tags),
      roadSize,
      line: positions,
    });
  }
  return ways;
}

const [waysPath, extractAt, outDir = STREET_DIRECTORY] = process.argv.slice(2);
if (!waysPath || !extractAt) {
  console.error(
    'Usage: node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/search/streets.mjs <named-highways.geojsonseq> <extract timestamp> [out dir]',
  );
  process.exit(2);
}

const ways = await readWays(waysPath);
const { cityOf, barangayOf } = placeFinder(readAreas());
const streets = streetsOf(ways, cityOf).map((street) => ({
  ...street,
  city: street.city?.displayName ?? null,
  barangay: barangayOf(street.point)?.displayName ?? null,
}));
const files = streetFiles(streets, extractAt);
const problems = streetFilesProblems(files);
const keyless = streets.filter((street) => keysOfStreet(street).length === 0);
const withCity = streets.filter((street) => street.city).length;
console.error(`${ways.length} named street ways joined into ${streets.length} streets.`);
console.error(
  `${withCity} name their city; ${streets.filter((s) => s.barangay).length} their barangay.`,
);
// A name with no two letters or digits ("5", "中山路") is in no file: no query can find it.
console.error(`${keyless.length} have no key: ${keyless.map((s) => `“${s.name}”`).join(', ')}`);
for (const line of streetSizeLines(files)) console.error(line);
for (const problem of problems) console.error(`Street files: ${problem}`);
// Nothing is written over the last good files when these are not sound.
if (problems.length > 0) process.exit(1);

// The folder is written afresh: a key no street has any more leaves no file behind.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const [name, text] of files) writeFileSync(join(outDir, name), text);
