// The fares file (docs/published-map-contract.md, "Fares"): every ride fares.json asks the
// website's tables about, priced from the published file, then a made-up file's rides, and which
// files the reader takes.
import { fareCases } from './fare-cases.mjs';
import { FUTURE, madeUpFares } from '../made-up-fares.mjs';
import { fareFromFile, readFareFile } from '../../../src/features/routes/published/fare-file.ts';
import { MAP_FILE_TOO_NEW } from '../../../src/features/routes/published/map-file.ts';

const ride = (given) => ({
  mode: 'jeepney',
  line: null,
  metres: 0,
  from: null,
  to: null,
  ...given,
});

const MODE_OF_LINE = { 'LRT-1': 'lrt', 'LRT-2': 'lrt', 'MRT-3': 'mrt' };

/** The published file's rides, each with the answer the website's tables give, never the file's. */
const publishedCases = (maps) =>
  fareCases(maps)
    .cases.filter(({ rule }) => rule === 'rideFare' || rule === 'railFares')
    .map(({ input, expected }) => ({
      rule: 'fareFromFile',
      input: {
        file: 'published',
        ...ride(input.line ? { ...input, mode: MODE_OF_LINE[input.line] } : input),
      },
      expected: input.mode === 'ferry' ? 'free' : expected?.regular ? expected : null,
    }));

function madeUpCases() {
  const file = readFareFile(madeUpFares());
  const dates = ['2025-12-31', '2026-01-01', '2029-12-31', FUTURE];
  const byDistance = ['jeepney', 'bus', 'tricycle', 'cable_car'].flatMap((mode) =>
    // At 72 km the bus's discount comes out otherwise if it is cut to whole centavos first.
    [1500, 4300, 9000, 72_000].map((metres) => ({ mode, metres })),
  );
  const byStation = ['LRT-1', 'MRT-7', 'LRT-2'].flatMap((line) =>
    [
      ['Uno', 'Dos'],
      ['FIRST street', 'Tres'],
      ['Dos', 'Dos'],
      ['Uno', 'Cuatro'],
      ['Uno', null],
    ].map(([from, to]) => ({ mode: 'lrt', line, from, to, metres: 5000 })),
  );
  return [...byDistance, ...byStation].flatMap((given) =>
    dates.map((date) => {
      const input = ride({ ...given, date });
      return {
        rule: 'fareFromFile',
        input: { file: 'made-up', ...input },
        expected: fareFromFile(file, input),
      };
    }),
  );
}

function readingOf(raw) {
  try {
    readFareFile(raw);
    return { isRefused: false };
  } catch (error) {
    return { isRefused: true, isTooNew: error.message === MAP_FILE_TOO_NEW };
  }
}

function readerCases() {
  const file = madeUpFares();
  const { schema: _schema, ...unnumbered } = file;
  const [jeepney, bus] = file.by_distance;
  const [lrt1] = file.by_station;
  const withJeepney = (rules) => ({ ...file, by_distance: [{ ...jeepney, rules }, bus] });
  const [{ regular }] = lrt1.tables;
  const withPrices = (card, ticket) => ({
    ...file,
    by_station: [{ ...lrt1, tables: [{ ...lrt1.tables[0], regular: { card, ticket } }] }],
  });
  const { per_km: _perKm, ...unpriced } = jeepney.rules[0];
  return [
    ['a file with fields, modes and lines the reader does not know', file],
    ['a newer shape is refused as too new', { ...file, schema: 2 }],
    ['a newer shape is too new whatever is in it', { schema: 2 }],
    ['no shape number is refused', unnumbered],
    ['a file that is not the fares is refused', { hello: 'world' }],
    ['a rule short of a number refuses the file', withJeepney([unpriced])],
    ['a mode with no rule refuses the file', withJeepney([])],
    ['rules not oldest first refuse the file', withJeepney(jeepney.rules.toReversed())],
    ['a mode listed twice refuses the file', { ...file, by_distance: [jeepney, jeepney] }],
    ['a line listed twice refuses the file', { ...file, by_station: [lrt1, lrt1] }],
    ['a ticket cheaper than the card refuses the file', withPrices(regular.ticket, regular.card)],
    [
      'a fare for the card and none for the ticket refuses the file',
      withPrices(
        regular.card,
        regular.ticket.map((row) => row.map(() => null)),
      ),
    ],
    [
      'a table without a row for each station refuses the file',
      { ...file, by_station: [{ ...lrt1, stations: [...lrt1.stations, ['Cuatro']] }] },
    ],
  ].map(([name, raw]) => ({
    rule: 'readFareFile',
    name,
    input: { file: raw },
    expected: readingOf(raw),
  }));
}

export const fareFileCases = (maps) => ({
  about:
    "Rides priced from a fares file alone. `file` is `published` (fare-file-published.json) or `made-up` (fare-file-made-up.json), and for `readFareFile` the file itself. The published file's answers are the website's own tables', the same as fares.json. \"free\" is a ride nobody pays for, and null no fare.",
  functions: ['src/features/routes/published/fare-file.ts fareFromFile, readFareFile'],
  cases: [...publishedCases(maps), ...madeUpCases(), ...readerCases()],
});
