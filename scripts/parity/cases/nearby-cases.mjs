// The routes near a point: which, how far off, where each is boarded, and how far it rides from there.
import { at6, cm } from '../case-text.mjs';
import { compassWay } from '../../../src/features/routes/model/compass-way.ts';
import { passesModePicks } from '../../../src/features/routes/model/mode-filter.ts';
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
});

function nearCase(map, at, picks) {
  const near = routesNearby(
    at,
    map.hotspots,
    map.links,
    map.directions,
    (v) => passesModePicks(v, picks),
    compassWay(at),
  );
  return {
    rule: 'routesNearby',
    input: { map: map.name, at, picks },
    expected: near.map(({ routeId, ways }) => ({ routeId, ways: ways.map(wayOf) })),
  };
}

function mapCases(map) {
  // About 100 m north-east of a place, so a route is seldom exactly underfoot.
  const points = map.hotspots
    .filter((_, i) => i % EVERY === 0)
    .map(({ point: { coordinates } }) => at6([coordinates[0] + 0.0007, coordinates[1] + 0.0006]));
  const picks = [['jeep'], ['bus', 'train', 'ferry']];
  return [
    ...points.map((at) => nearCase(map, at, [])),
    ...points.slice(0, 6).flatMap((at) => picks.map((picked) => nearCase(map, at, picked))),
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

export const nearbyCases = (maps) => ({
  about:
    "The routes near a point, nearest first, asked of the index alone (its overviews), with the commuter at the point. `picks` are the mode filter's, none for every route. `place` is null where the ride is flagged down on the road, far from the place its trip opens from (`board`).",
  functions: [
    'src/features/routes/model/routes-nearby.ts routesNearby, hasMovedEnough',
    'src/features/routes/model/walk-words.ts roundedWalkM, distanceInWords, walkMinutes',
  ],
  cases: [...maps.flatMap(mapCases), ...wordCases(), ...movedCases()],
});
