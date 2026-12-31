// Fares: a jeep's and the Carousel's by distance and date, a train's by its two stations, and how
// pesos are written.
import { manilaDate, rideFare } from '../../../src/features/routes/model/fares.ts';
import { hotspotLabel } from '../../../src/features/routes/model/hotspots.ts';
import { peso, pesoRange } from '../../../src/features/routes/model/peso.ts';
import {
  DISCOUNT_FROM,
  HALF_FARE_FROM,
  railFares,
  stationIndex,
} from '../../../src/features/routes/model/rail-fares.ts';
import { RAIL_LINES } from '../../../src/features/routes/model/routes.ts';
import { transportModeSchema } from '../../../src/features/routes/model/direction-schema.ts';

/** The day the cases are priced on, and days either side of each change of fare. */
export const FARE_DATE = '2026-12-31';
const ROAD_DATES = ['2023-10-07', '2023-10-08', '2026-09-27', '2026-09-28', FARE_DATE];
const METRES = [0, 900, 3999, 4000, 4001, 5000, 5001, 7400, 9999.99, 12345.6, 23800, 60000];

const roadCases = () =>
  transportModeSchema.options.flatMap((mode) =>
    // A mode no rule prices has one answer whatever the distance: asked once a date.
    ROAD_DATES.flatMap((date) =>
      (rideFare(mode, 5000, FARE_DATE) ? METRES : [5000]).map((metres) => ({
        rule: 'rideFare',
        input: { mode, metres, date },
        expected: {
          regular: rideFare(mode, metres, date) ?? null,
          discounted: rideFare(mode, metres, date, 'discounted') ?? null,
        },
      })),
    ),
  );

/** A line's stations as the map names them, in its table's order. */
function stationsOf(line, hotspots) {
  const labels = hotspots.filter((h) => h.line === line).map(hotspotLabel);
  return labels
    .filter((label) => stationIndex(line, label) >= 0)
    .sort((a, b) => stationIndex(line, a) - stationIndex(line, b));
}

const railCase = (line, from, to, date) => ({
  rule: 'railFares',
  input: { line, from, to, date },
  expected: railFares(line, from, to, date) ?? null,
});

function railCases({ hotspots }) {
  const dayBefore = (date) => new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
  const dates = [DISCOUNT_FROM, HALF_FARE_FROM].flatMap((date) => [dayBefore(date), date]);
  return RAIL_LINES.flatMap((line) => {
    const stations = stationsOf(line, hotspots);
    const [first, last] = [stations[0], stations.at(-1)];
    return [
      ...stations.flatMap((from) => stations.map((to) => railCase(line, from, to, FARE_DATE))),
      ...dates.map((date) => railCase(line, first, last, date)),
      railCase(line, first, 'No Such Station', FARE_DATE),
    ];
  });
}

const pesoCases = () => [
  ...[0, 1300, 1850, 1925].map((centavos) => ({
    rule: 'peso',
    input: { centavos },
    expected: peso(centavos),
  })),
  ...[
    [1400, 1400],
    [2600, 2800],
    [1925, 2075],
    [1650, 1700],
  ].map(([low, high]) => ({
    rule: 'pesoRange',
    input: { low, high },
    expected: pesoRange(low, high),
  })),
];

/** The date a fare is asked for, either side of midnight in Manila. */
const dateCases = () =>
  ['2026-09-27T15:59:59Z', '2026-09-27T16:00:00Z', '2026-12-31T16:30:00Z'].map((instant) => ({
    rule: 'manilaDate',
    input: { instant },
    expected: manilaDate(new Date(instant)),
  }));

export const fareCases = ([kept]) => ({
  about:
    'Fares as the cards write them. null is no fare: no rule prices the mode, the date or the station.',
  functions: [
    'src/features/routes/model/fares.ts rideFare, manilaDate',
    'src/features/routes/model/rail-fares.ts railFares',
    'src/features/routes/model/peso.ts peso, pesoRange',
  ],
  cases: [...roadCases(), ...railCases(kept), ...pesoCases(), ...dateCases()],
});
