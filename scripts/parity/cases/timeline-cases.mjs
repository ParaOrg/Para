// Each drawn direction's trip as its card reads it: its rows, where its ride lies, its length, its
// fare and its time, and the stretches where its line passes its hintuans.
import { FARE_DATE } from './fare-cases.mjs';
import { cm } from '../case-text.mjs';
import { rideFare } from '../../../src/features/routes/model/fares.ts';
import { passBoxes, stretchesPast } from '../../../src/features/routes/model/line-pass.ts';
import { publishedStretches } from '../../../src/features/routes/model/published-pass.ts';
import { railFares } from '../../../src/features/routes/model/rail-fares.ts';
import { isDrawn, isLoop } from '../../../src/features/routes/model/routes.ts';
import { estimateTravel } from '../../../src/features/routes/model/travel-time.ts';
import {
  tripRows,
  tripTimeline,
  wholeRideMetres,
} from '../../../src/features/routes/model/trip-timeline.ts';
import { vehicleOf } from '../../../src/features/routes/model/vehicles.ts';
import { lineLength } from '../../../src/shared/utils/geo.ts';

/** A ride's pesos: a train's between two stations, any other's by its metres. */
export function faresOf(v, metres, fromLabel, toLabel) {
  const byStation = railFares(v.route.routeCode, fromLabel, toLabel, FARE_DATE);
  if (byStation) return byStation;
  const regular = rideFare(v.route.mode, metres, FARE_DATE);
  const discounted = rideFare(v.route.mode, metres, FARE_DATE, 'discounted');
  return regular && discounted ? { regular, discounted } : null;
}

function expectedOf(map, v, tip) {
  const timeline = tripTimeline(v, map.hotspots, map.along(v), tip);
  const { from, to, before, between, after, span } = timeline;
  const metres = wholeRideMetres(v, span);
  const vehicle = vehicleOf(v);
  const boxes = passBoxes(map.hotspots);
  const fromFile = publishedStretches(v, boxes);
  const stretches = fromFile ?? stretchesPast(v, boxes);
  return {
    from,
    to,
    before,
    between,
    after,
    span: { fromM: cm(span.fromM), toM: cm(span.toM), lineM: cm(span.lineM) },
    metres: cm(metres),
    fare: faresOf(v, metres, from?.label, to?.label),
    minutes: vehicle && estimateTravel(vehicle, metres, between.length),
    stretches: {
      isFromFile: fromFile !== null,
      metres: stretches.map(({ geometry }) => cm(lineLength(geometry.coordinates))),
    },
  };
}

/** The tips a loop is asked from: none, and a row halfway round. None for a trip that is no loop. */
export function tipsOf(map, v) {
  if (!isLoop(v)) return [null];
  const rows = tripRows(tripTimeline(v, map.hotspots, map.along(v)));
  return [null, rows[Math.floor(rows.length / 2)].id];
}

export const timelineCases = (maps) => ({
  about: `Each drawn direction's trip. \`line\` is what it is asked with: "overview", the index's line, before its line file is read, or "full", its line file's. \`tip\` is the row a loop leaves from. Fares are priced on ${FARE_DATE}; null is no fare. \`minutes\` counts a stop for each row between, and is null for a vehicle with no estimate. \`stretches\` are where the line passes its hintuans: whether the line file's own could be used, and each one's length.`,
  functions: [
    'src/features/routes/model/trip-timeline.ts tripTimeline, wholeRideMetres',
    'src/features/routes/model/linked-hotspots.ts linkedHotspots',
    'src/features/routes/model/fares.ts rideFare',
    'src/features/routes/model/rail-fares.ts railFares',
    'src/features/routes/model/travel-time.ts estimateTravel',
    'src/features/routes/model/published-pass.ts publishedStretches',
    'src/features/routes/model/line-pass.ts stretchesPast',
  ],
  cases: maps.flatMap((map) =>
    map.directions.filter(isDrawn).flatMap((direction) =>
      [
        ['overview', direction],
        ['full', map.withFullLine(direction)],
      ].flatMap(([line, v]) =>
        tipsOf(map, v).map((tip) => ({
          input: { map: map.name, direction: v.id, line, tip },
          expected: expectedOf(map, v, tip),
        })),
      ),
    ),
  ),
});
