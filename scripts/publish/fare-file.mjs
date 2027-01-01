// The fares file, public/data/fares.v1.json: the website's own fare tables as data, for the
// commuter apps (docs/published-map-contract.md, "Fares").
//
//   npm run fares:write         writes the file
//
// The tables in src/features/routes/model/ (fares.ts, rail-fares.ts) are the only place a fare is
// changed. Change one, run this, and commit both: tests/unit/fare-file-test.mjs fails until the
// file says what the tables do. The nightly publish writes the file again beside the index and
// check-map-data.mjs reads it back. It reads no database, and has no date of its own in it, so the
// same tables always write the same bytes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transportModeSchema } from '../../src/features/routes/model/direction-schema.ts';
import { DISCOUNT, ROUND_TO, rulesFor } from '../../src/features/routes/model/fares.ts';
import {
  DISCOUNT_FROM,
  HALF_FARE_FROM,
  RAIL_STATIONS,
  railFare,
} from '../../src/features/routes/model/rail-fares.ts';
import { isFerry, RAIL_LINES } from '../../src/features/routes/model/routes.ts';
import { FARE_FILE_SCHEMA } from '../../src/features/routes/published/fare-file-schema.ts';
import { readFareFile } from '../../src/features/routes/published/fare-file.ts';

/** How the sources of the trains' fares are said, in the file. */
const DISCOUNTED_HALF = 'half for students, seniors and PWDs since 16 Jul 2025';
const EVERYONE_HALF = 'half for every rider since 23 Mar 2026, until further notice (DOTr)';
const LRTA = 'LRTA fare matrix effective 2 Aug 2023';
const MRT3 = 'MRT-3 fare guide effective 4 Jan 2015';

/**
 * Each train line's tables, oldest first: the first day of each, and where its fares come from
 * (docs/research/rail-fares.md). The first is the day both of a card's fares are known, regular
 * and discounted; before it the website shows none. A day railFare's answers change needs a row
 * here: the unit check prices every two stations in every month to find one left out.
 */
const RAIL_TABLES = {
  'LRT-1': [
    {
      from: DISCOUNT_FROM,
      source: `LRMC fare matrix effective 2 Apr 2025; ${DISCOUNTED_HALF}`,
    },
  ],
  'LRT-2': [
    { from: DISCOUNT_FROM, source: `${LRTA}; ${DISCOUNTED_HALF}` },
    { from: HALF_FARE_FROM, source: `${LRTA}; ${EVERYONE_HALF}` },
  ],
  'MRT-3': [
    { from: DISCOUNT_FROM, source: `${MRT3}; ${DISCOUNTED_HALF}` },
    { from: HALF_FARE_FROM, source: `${MRT3}; ${EVERYONE_HALF}` },
  ],
};

const distanceEntries = () =>
  transportModeSchema.options.flatMap((mode) => {
    const rules = rulesFor(mode);
    if (!rules) return [];
    return {
      mode,
      rules: rules.map(({ from, minimum, minimumKm, perKm, source }) => ({
        from,
        minimum,
        minimum_km: minimumKm,
        per_km: perKm,
        discount_percent: Math.round(DISCOUNT * 100),
        round_to: ROUND_TO,
        source,
      })),
    };
  });

function pricesOn(line, date, kind) {
  const names = RAIL_STATIONS[line].map(([label]) => label);
  const matrix = (way) =>
    names.map((from) => names.map((to) => railFare(line, from, to, date, kind)?.[way] ?? null));
  return { card: matrix('card'), ticket: matrix('ticket') };
}

const stationEntries = () =>
  RAIL_LINES.map((line) => ({
    line,
    stations: RAIL_STATIONS[line],
    tables: RAIL_TABLES[line].map(({ from, source }) => ({
      from,
      source,
      regular: pricesOn(line, from, 'regular'),
      discounted: pricesOn(line, from, 'discounted'),
    })),
  }));

/** The file's text, read back by its own reader first. A table's row, or a station's names, to a line. */
export function fareFileText() {
  const file = {
    schema: FARE_FILE_SCHEMA,
    free: transportModeSchema.options.filter(isFerry).map((mode) => ({ mode })),
    by_distance: distanceEntries(),
    by_station: stationEntries(),
  };
  readFareFile(file);
  const text = JSON.stringify(file, null, 1);
  return `${text.replace(/\[[^[\]{}]+\]/g, (row) => JSON.stringify(JSON.parse(row)))}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { dataPaths } = await import('./write-files.mjs');
  const path = dataPaths(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')).fares;
  mkdirSync(dirname(path), { recursive: true });
  const text = fareFileText();
  writeFileSync(path, text);
  console.log(`${path}: ${text.length} bytes`);
}
