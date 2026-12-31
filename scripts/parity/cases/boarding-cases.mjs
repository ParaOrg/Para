// Where a trip opened from the routes near a commuter is boarded, and the tip a loop leaves from.
import { at6, cm } from '../case-text.mjs';
import { fromYouBoard, placesBoarding } from '../../../src/features/routes/model/board-split.ts';
import { boardingPlaces } from '../../../src/features/routes/model/boarding-places.ts';
import { nearestPlace } from '../../../src/features/routes/model/lines-near.ts';
import { usableNear } from '../../../src/features/routes/model/loop-tip.ts';
import { placeKey } from '../../../src/features/routes/model/places.ts';
import { travelLine } from '../../../src/features/routes/model/ride.ts';
import {
  directionEndHotspots,
  isDrawn,
  isLoop,
} from '../../../src/features/routes/model/routes.ts';
import { loopTip } from '../../../src/features/routes/model/timeline.ts';
import { lineLength } from '../../../src/shared/utils/geo.ts';

/** `point` moved about `metres` north and as far east. */
const awayFrom = ([x, y], metres) => at6([x + metres / 107_600, y + metres / 111_195]);

/** The box a trip opened from the list boards at: the nearest place its direction is boarded at. */
function listedBoard(map, v, start) {
  const at = boardingPlaces(map.hotspots, map.links, map.directions);
  const ids = [...at].filter(([, directions]) => directions.includes(v.id)).map(([id]) => id);
  return nearestPlace(start, ids, new Map(map.hotspots.map((h) => [h.id, h])));
}

/**
 * Whether the place found is another box of the place the direction goes to. placesBoarding leaves
 * out only the destination's own box, so Vice Versa can board there; no case asks for that answer.
 */
function boardsWhereItGoes(map, v, board) {
  const to = map.hotspots.find((h) => h.id === directionEndHotspots(v).toHotspot);
  return !!board?.place && !!to && !isLoop(v) && placeKey(board.place) === placeKey(to);
}

function boardCase(map, v, start, opened) {
  const listed = opened === 'list' ? listedBoard(map, v, start) : null;
  const boarding =
    opened === 'list' ? [listed?.id].filter(Boolean) : placesBoarding(v, map.along(v));
  const board = fromYouBoard(v, map.hotspots, start, boarding);
  if (boardsWhereItGoes(map, v, board)) return [];
  const found = {
    rule: 'fromYouBoard',
    input: { map: map.name, direction: v.id, start, opened },
    expected: {
      boarding,
      board: board && {
        place: board.place?.id ?? null,
        at: at6(board.at),
        aheadM: cm(lineLength(board.ahead)),
        behindM: cm(lineLength(board.behind)),
      },
    },
  };
  return [found];
}

/** From near the middle of the line, and from beside where it goes, where no one boards. */
function boardCases(map, direction) {
  const v = map.withFullLine(direction);
  const line = travelLine(v, map.hotspots);
  const starts = [awayFrom(line[Math.floor(line.length / 2)], 60), awayFrom(line.at(-1), 5)];
  return starts.flatMap((start) =>
    ['list', 'vice-versa'].flatMap((opened) => boardCase(map, v, start, opened)),
  );
}

function tipCases(map, v) {
  const along = map.along(v);
  const middle = along[Math.floor(along.length / 2)];
  const at = awayFrom(middle.point.coordinates, 30);
  const wheres = [
    null,
    { at, accuracyM: 20 },
    { at, accuracyM: 201 },
    { at: awayFrom(at, 9000), accuracyM: 20 },
  ];
  return [
    ...wheres.map((where) => ({ where, openedFrom: null })),
    { where: null, openedFrom: middle },
  ].map(({ where, openedFrom }) => ({
    rule: 'loopTip',
    input: { map: map.name, direction: v.id, where, openedFrom: openedFrom?.id ?? null },
    expected: loopTip(along, usableNear(along, where), openedFrom),
  }));
}

export const boardingCases = (maps) => ({
  about:
    "Where a commuter at `start` boards a direction, asked with its full line: `opened` is how the trip was opened: from the `list` of routes near, which boards it at the nearest place of boardingPlaces, or by `vice-versa` from the other direction, which asks placesBoarding. `boarding` are the places offered, `place` the one chosen, or null where it is flagged down on the road, `at` the point on its line, and `aheadM` and `behindM` the line's metres either side of it. `loopTip` is the row a loop's trip leaves from, by where the commuter is (`where`, a fix and its accuracy) or the place it was opened from.",
  functions: [
    'src/features/routes/model/board-split.ts fromYouBoard, placesBoarding',
    'src/features/routes/model/boarding-places.ts boardingPlaces',
    'src/features/routes/model/lines-near.ts nearestPlace',
    'src/features/routes/model/loop-tip.ts usableNear',
    'src/features/routes/model/timeline.ts loopTip',
  ],
  cases: maps.flatMap((map) => {
    const drawn = map.directions.filter(isDrawn);
    return [
      ...drawn.flatMap((direction) => boardCases(map, direction)),
      ...drawn.filter(isLoop).flatMap((v) => tipCases(map, map.withFullLine(v))),
    ];
  }),
});
