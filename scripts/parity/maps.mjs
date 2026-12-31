// The two maps the cases are asked of, each read by the app's own reader: the kept map the browser
// suites use (a real publish, held still, so a nightly publish never moves a case), and a made-up one
// for what it has none of.
import { frozenMap } from '../../tests/e2e/fixtures/frozen-map.mjs';
import { besideReader } from '../../src/features/routes/model/beside-source.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import { linkedHotspots } from '../../src/features/routes/model/linked-hotspots.ts';
import { directionLine } from '../../src/features/routes/model/routes.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { MAP_FILE_URL } from '../../src/features/routes/published/map-file.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import { madeUpMap } from './made-up-map.mjs';

// As the public page reads the stops beside a line: from the line files alone (trip-detail.tsx).
setBeside(besideReader(null));

function readMap(name, { index, lines }) {
  const { directions, hotspots, links } = readIndexFile(index, MAP_FILE_URL);
  const lineFiles = new Map(lines.map((line) => [line.id, line]));
  return {
    name,
    index,
    lines,
    directions,
    hotspots,
    links,
    /** The direction with its full line, as its trip holds it; with its overview when it has no file. */
    withFullLine(direction) {
      const file = lineFiles.get(direction.id);
      const shape = file ? readLineFile(file, direction.id) : null;
      return shape ? { ...direction, shape } : direction;
    },
    /** The hotspots the direction is linked to, in the order its line reaches them. */
    along: (direction) => linkedHotspots(links, hotspots, direction.id, directionLine(direction)),
  };
}

/** The maps by name, the names the cases give under `map`. */
export const parityMaps = () => [readMap('kept', frozenMap()), readMap('made-up', madeUpMap())];
