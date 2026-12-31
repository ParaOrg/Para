// Rides picked on a trip's timeline: from one row to another, either way round, and to the trip's ends.
import { faresOf, tipsOf } from './timeline-cases.mjs';
import { at6, cm } from '../case-text.mjs';
import { rowsOutsideRide } from '../../../src/features/routes/model/ride-rows.ts';
import { rideSpan, rideToEnd } from '../../../src/features/routes/model/ride.ts';
import { rowStops } from '../../../src/features/routes/model/row-stops.ts';
import { isDrawn, isLoop } from '../../../src/features/routes/model/routes.ts';
import { tripRows, tripTimeline } from '../../../src/features/routes/model/trip-timeline.ts';

/** The picks a trip is asked with: a start row (null, the trip's own Start), and an end row or end. */
function picksOf(rows) {
  const early = rows[Math.floor(rows.length / 3)]?.id;
  const late = rows[Math.floor((2 * rows.length) / 3)]?.id;
  if (!early || !late) return [];
  const picks = [
    { start: null, end: late },
    { start: early, end: 'to' },
    { start: late, end: 'from' },
  ];
  return early === late
    ? picks
    : [...picks, { start: early, end: late }, { start: late, end: early }];
}

/** Rides to a row past the trip's own ends, and back from it, on a trip that has one. */
function picksBeyond({ before, between, after }) {
  const middle = between[Math.floor(between.length / 2)]?.id ?? null;
  return [before.at(0), after.at(-1)]
    .filter(Boolean)
    .flatMap(({ id }) => [
      { start: null, end: id },
      { start: id, end: 'to' },
      { start: id, end: middle },
    ])
    .filter(({ end }) => end !== null);
}

function rideCase(map, v, tip, timeline, { start, end }) {
  const { between, before, after } = timeline;
  const isEnd = end === 'from' || end === 'to';
  const ride = isEnd
    ? rideToEnd(v, map.hotspots, start, end, tip)
    : rideSpan(v, map.hotspots, start, end, tip);
  const labelOf = (id) => tripRows(timeline).find((row) => row.id === id)?.label;
  const outside = rowsOutsideRide(
    between,
    start,
    isEnd ? null : end,
    isEnd ? end : null,
    isLoop(v),
    { before, after },
  );
  return {
    rule: 'ride',
    input: { map: map.name, direction: v.id, tip, start, end },
    expected: ride && {
      metres: cm(ride.metres),
      from: at6(ride.from),
      at: at6(ride.at),
      isBackwards: ride.isBackwards,
      fare: faresOf(
        v,
        ride.metres,
        start === null ? timeline.from?.label : labelOf(start),
        isEnd ? timeline[end]?.label : labelOf(end),
      ),
      rowsOutside: [...outside],
    },
  };
}

const dotsCase = (map, v, { between }) => ({
  rule: 'rowStops',
  input: { map: map.name, direction: v.id },
  expected: rowStops(v, map.hotspots, between).map(({ id, at }) => ({ id, at: at6(at) })),
});

export const rideCases = (maps) => ({
  about:
    'Rides picked on each drawn trip, asked with its full line, a loop with the row it leaves from (`tip`), null for the first its line passes. `start` is a row, or null for the trip\'s own Start; `end` a row, or "from" or "to" for one of the trip\'s ends. A null answer is a ride the line cannot be cut for. `rowsOutside`, the rows the ride leaves out, is a set: its order says nothing. `rowStops` is where each row between the ends has its dot on the line.',
  functions: [
    'src/features/routes/model/ride.ts rideSpan, rideToEnd',
    'src/features/routes/model/ride-rows.ts rowsOutsideRide',
    'src/features/routes/model/row-stops.ts rowStops',
    'src/features/routes/model/fares.ts rideFare',
    'src/features/routes/model/rail-fares.ts railFares',
  ],
  cases: maps.flatMap((map) =>
    map.directions.filter(isDrawn).flatMap((direction) => {
      const v = map.withFullLine(direction);
      return tipsOf(map, v).flatMap((tip) => {
        const timeline = tripTimeline(v, map.hotspots, map.along(v), tip);
        return [
          ...(tip === null ? [dotsCase(map, v, timeline)] : []),
          ...[...picksOf(timeline.between), ...picksBeyond(timeline)].map((picks) =>
            rideCase(map, v, tip, timeline, picks),
          ),
        ];
      });
    }),
  ),
});
