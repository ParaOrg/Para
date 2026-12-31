// Where a trip opened from the routes near a commuter is boarded, and the tip a loop leaves from.
import { at6, cm } from '../case-text.mjs';
import { fromYouBoard, placesBoarding } from '../../../src/features/routes/model/board-split.ts';
import { usableNear } from '../../../src/features/routes/model/loop-tip.ts';
import { isDrawn, isLoop } from '../../../src/features/routes/model/routes.ts';
import { loopTip } from '../../../src/features/routes/model/timeline.ts';
import { lineLength } from '../../../src/shared/utils/geo.ts';

/** `point` moved about `metres` north and as far east. */
const awayFrom = ([x, y], metres) => at6([x + metres / 107_600, y + metres / 111_195]);

function boardCase(map, v, start) {
  const boarding = placesBoarding(v, map.along(v));
  const board = fromYouBoard(v, map.hotspots, start, boarding);
  return {
    rule: 'fromYouBoard',
    input: { map: map.name, direction: v.id, start },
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
}

/** From near the middle of the line, and from past where it goes, where no one boards. */
function boardCases(map, direction) {
  const v = map.withFullLine(direction);
  const line = v.shape.coordinates;
  const starts = [awayFrom(line[Math.floor(line.length / 2)], 60), awayFrom(line.at(-1), 5)];
  return starts.map((start) => boardCase(map, v, start));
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
    "Where a commuter at `start` boards a direction, asked with its full line: `boarding` are the places it is boarded at, `place` the one chosen, or null where it is flagged down on the road, `at` the point on its line, and `aheadM` and `behindM` the line's metres either side of it. `loopTip` is the row a loop's trip leaves from, by where the commuter is (`where`, a fix and its accuracy) or the place it was opened from.",
  functions: [
    'src/features/routes/model/board-split.ts fromYouBoard, placesBoarding',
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
