// The routes near a point: which, how far off, where each is boarded, and how far it rides from there.
import { faresOf } from './timeline-cases.mjs';
import { at6, cm } from '../case-text.mjs';
import { compassWay } from '../../../src/features/routes/model/compass-way.ts';
import { hotspotLabel } from '../../../src/features/routes/model/hotspots.ts';
import { passesModePicks } from '../../../src/features/routes/model/mode-filter.ts';
import {
  hasMovedMapNow,
  nearbyFrom,
  nearbyPoint,
} from '../../../src/features/routes/model/nearby-from.ts';
import { directionEnds } from '../../../src/features/routes/model/routes.ts';
import { hasMovedEnough, routesNearby } from '../../../src/features/routes/model/routes-nearby.ts';
import {
  distanceInWords,
  roundedWalkM,
  walkMinutes,
} from '../../../src/features/routes/model/walk-words.ts';

/** One place in this many is stood beside. */
const EVERY = 6;

const wayOf = ({ direction, board, place, distanceM, rideM }) => ({
  direction: direction.id,
  board: board.id,
  place: place?.id ?? null,
  distanceM: cm(distanceM),
  rideM: cm(rideM),
  fare:
    faresOf(direction, rideM, hotspotLabel(board), directionEnds(direction).to)?.regular ?? null,
});

/** Closer than this but not equal, two routes' order is a matter of a float's last digits. */
const TOO_CLOSE_M = 0.01;

/** Whether the order of these routes is one any language would work out. */
const isSteady = (near) =>
  near.every(({ ways: [way] }, i) => {
    const gap = i === 0 ? 0 : way.distanceM - near[i - 1].ways[0].distanceM;
    return gap === 0 || gap > TOO_CLOSE_M;
  });

/** The case at a point, or none where its order is not steady. `commuterAt`, when the point is the map's middle. */
function nearCase(map, at, picks, commuterAt = at) {
  const near = routesNearby(
    at,
    map.hotspots,
    map.links,
    map.directions,
    (v) => passesModePicks(v, picks),
    compassWay(commuterAt),
  );
  if (!isSteady(near)) return [];
  const found = {
    rule: 'routesNearby',
    input: { map: map.name, at, picks, commuterAt },
    expected: near.map(({ routeId, ways }) => ({ routeId, ways: ways.map(wayOf) })),
  };
  return [found];
}

function mapCases(map) {
  // About 100 m north-east of a place, so a route is seldom exactly underfoot.
  const points = map.hotspots
    .filter((_, i) => i % EVERY === 0)
    .map(({ point: { coordinates } }) => at6([coordinates[0] + 0.0007, coordinates[1] + 0.0006]));
  const picks = [['jeep'], ['bus', 'train', 'ferry']];
  return [
    ...points.flatMap((at) => nearCase(map, at, [])),
    ...points.slice(0, 12).flatMap((at) => nearCase(map, at, [], points.at(-1))),
    ...points.slice(0, 6).flatMap((at) => picks.flatMap((picked) => nearCase(map, at, picked))),
  ];
}

const wordCases = () =>
  [0, 4, 86, 334, 994, 996, 1249, 2100].map((metres) => ({
    rule: 'words',
    input: { metres },
    expected: {
      roundedWalkM: roundedWalkM(metres),
      distanceInWords: distanceInWords(metres),
      walkMinutes: walkMinutes(metres),
    },
  }));

const movedCases = () => {
  const here = [121.05, 14.6];
  return [
    [null, null],
    [null, here],
    [here, null],
    [here, [121.0504, 14.6]],
    [here, [121.0505, 14.6]],
  ].map(([from, to]) => ({
    rule: 'hasMovedEnough',
    input: { from, to },
    expected: hasMovedEnough(from, to),
  }));
};

const EITHER = [false, true];

/** Every state of the locator and the map, and whose point the list is then measured from. */
const fromCases = () => [
  ...EITHER.flatMap((hasFix) =>
    EITHER.flatMap((isOnCommuter) =>
      EITHER.map((hasMovedMap) => ({ hasFix, isOnCommuter, hasMovedMap })),
    ),
  ).map((input) => ({ rule: 'nearbyFrom', input, expected: nearbyFrom(input) })),
  ...EITHER.flatMap((wasOnCommuter) =>
    EITHER.flatMap((isOnCommuter) =>
      EITHER.map((hasMovedMap) => ({ wasOnCommuter, isOnCommuter, hasMovedMap })),
    ),
  ).map((input) => ({ rule: 'hasMovedMapNow', input, expected: hasMovedMapNow(input) })),
  ...['commuter', 'middle', null].flatMap((live) =>
    [null, [121.05, 14.6]].flatMap((commuterAt) =>
      [null, [121.06, 14.61]].map((middleAt) => ({
        rule: 'nearbyPoint',
        input: { live, commuterAt, middleAt },
        expected: nearbyPoint(live, commuterAt, middleAt),
      })),
    ),
  ),
];

export const nearbyCases = (maps) => ({
  about:
    "The routes near a point, nearest first, asked of the index alone (its overviews), from the point `at`; `commuterAt` is where the commuter is, elsewhere when the point is the middle of the map, and settles only which of two ways as near goes first. `picks` are the mode filter's, none for every route. `place` is null where the ride is flagged down on the road, far from the place its trip opens from (`board`).",
  functions: [
    'src/features/routes/model/routes-nearby.ts routesNearby, hasMovedEnough',
    'src/features/routes/model/nearby-from.ts nearbyFrom, hasMovedMapNow, nearbyPoint',
    'src/features/routes/model/walk-words.ts roundedWalkM, distanceInWords, walkMinutes',
  ],
  cases: [...maps.flatMap(mapCases), ...wordCases(), ...movedCases(), ...fromCases()],
});
