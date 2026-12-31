// Rides picked on a trip's timeline: from one row to another, either way round, and to the trip's ends.
import { faresOf } from './timeline-cases.mjs';
import { at6, cm } from '../case-text.mjs';
import { rowsOutsideRide } from '../../../src/features/routes/model/ride-rows.ts';
import { rideSpan, rideToEnd } from '../../../src/features/routes/model/ride.ts';
import { rowStops } from '../../../src/features/routes/model/row-stops.ts';
import { isDrawn, isLoop } from '../../../src/features/routes/model/routes.ts';
import { tripTimeline } from '../../../src/features/routes/model/trip-timeline.ts';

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

function rideCase(map, v, timeline, { start, end }) {
  const { between, before, after } = timeline;
  const isEnd = end === 'from' || end === 'to';
  const ride = isEnd
    ? rideToEnd(v, map.hotspots, start, end)
    : rideSpan(v, map.hotspots, start, end);
  const labelOf = (id) => between.find((row) => row.id === id)?.label;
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
    input: { map: map.name, direction: v.id, start, end },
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
    'Rides picked on each drawn trip, asked with its full line; a loop with no tip. `start` is a row, or null for the trip\'s own Start; `end` a row, or "from" or "to" for one of the trip\'s ends. A null answer is a ride the line cannot be cut for. `rowStops` is where each row between the ends has its dot on the line.',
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
      const timeline = tripTimeline(v, map.hotspots, map.along(v));
      return [
        dotsCase(map, v, timeline),
        ...picksOf(timeline.between).map((picks) => rideCase(map, v, timeline, picks)),
      ];
    }),
  ),
});
