// The parity cases as files: each one's name and text, worked out from the app's own rules and
// written nowhere. export.mjs writes them, and tests/unit/parity-cases-test.mjs holds the committed
// copies to them.
import { caseFileText } from './case-text.mjs';
import { boardingCases } from './cases/boarding-cases.mjs';
import { directionCases } from './cases/direction-cases.mjs';
import { fareCases } from './cases/fare-cases.mjs';
import { fareFileCases } from './cases/fare-file-cases.mjs';
import { hotspotCases } from './cases/hotspot-cases.mjs';
import { listCases } from './cases/list-cases.mjs';
import { nearbyCases } from './cases/nearby-cases.mjs';
import { readerCases } from './cases/reader-cases.mjs';
import { rideCases } from './cases/ride-cases.mjs';
import { timelineCases } from './cases/timeline-cases.mjs';
import { madeUpFares } from './made-up-fares.mjs';
import { parityMaps } from './maps.mjs';
import { fareFileText } from '../publish/fare-file.mjs';

/** Where the committed copies are, from the repository's root. */
export const PARITY_DIR = 'tests/parity-cases';

const CASES = {
  'boarding.json': boardingCases,
  'directions.json': directionCases,
  'fares.json': fareCases,
  'fares-from-file.json': fareFileCases,
  'hotspots.json': hotspotCases,
  'lists.json': listCases,
  'nearby.json': nearbyCases,
  'reader.json': readerCases,
  'rides.json': rideCases,
  'timelines.json': timelineCases,
};

/** A map as the cases name it: its index as served, on one line, and its line files, one to a line. */
const mapText = ({ index, lines }) =>
  `{"index": ${JSON.stringify(index)},\n"lines": [\n${lines.map((l) => JSON.stringify(l)).join(',\n')}\n]}\n`;

/** Every file of the export, its text by its name. */
export function parityFiles() {
  const maps = parityMaps();
  return new Map([
    ...maps.map((map) => [`map-${map.name}.json`, mapText(map)]),
    ['fare-file-published.json', fareFileText()],
    ['fare-file-made-up.json', `${JSON.stringify(madeUpFares(), null, 1)}\n`],
    ...Object.entries(CASES).map(([name, casesOf]) => [name, caseFileText(casesOf(maps))]),
  ]);
}
