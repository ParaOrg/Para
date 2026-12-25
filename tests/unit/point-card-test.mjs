// The card of the drawing's selected points: where one point's card stands on the map
// (src/features/studio/drawing/card-placement.ts), and what the cards say (point-card-words.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/point-card-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { CARD_GAP_PX, placeCard } =
  await import('../../src/features/studio/drawing/card-placement.ts');
const { gapsBetween, pointDetail, selectionDetail, sharedMode } =
  await import('../../src/features/studio/drawing/point-card-words.ts');

const CARD = { width: 304, height: 290 };
const MAP = { width: 1100, height: 800 };
const PHONE = { width: 358, height: 700 };

/** Whether a placed card covers its point, or its halo, and whether it is whole in the room. */
const read = (point, room, card = CARD) => {
  const { left, top, side } = placeCard(point, card, room);
  const isOver = (at, from, size) => at > from - CARD_GAP_PX && at < from + size + CARD_GAP_PX;
  return {
    side,
    isCovering: isOver(point.x, left, card.width) && isOver(point.y, top, card.height),
    isWhole:
      left >= 0 && top >= 0 && left + card.width <= room.width && top + card.height <= room.height,
  };
};

test('under its point where there is room, its pointer on the point', () => {
  const place = placeCard({ x: 500, y: 300 }, CARD, MAP);
  assert.deepEqual(place, { left: 348, top: 326, side: 'below', pointerAt: 152 });
});

test('over it near the foot, and beside it where it fits neither way', () => {
  assert.equal(read({ x: 500, y: 700 }, MAP).side, 'above');
  const low = { width: 1100, height: 400 };
  assert.equal(read({ x: 300, y: 200 }, low).side, 'right');
  assert.equal(read({ x: 1000, y: 200 }, low).side, 'left');
});

test('wherever the point is, the card is whole and clear of it', () => {
  for (const room of [MAP, PHONE])
    for (let x = 0; x <= room.width; x += room.width / 10)
      for (let y = 0; y <= room.height; y += room.height / 10) {
        const { isCovering, isWhole, side } = read({ x, y }, room);
        assert.ok(isWhole && !isCovering, `${side} at ${x}, ${y} of ${room.width}`);
      }
});

test('at the side of the map the card slides along, and its pointer stays off its round corners', () => {
  const { left, pointerAt } = placeCard({ x: 4, y: 300 }, CARD, MAP);
  assert.equal(left, 0);
  assert.equal(pointerAt, 28);
});

test('panned out of sight, the point keeps its card at the edge', () => {
  const place = placeCard({ x: 2000, y: 300 }, CARD, MAP);
  assert.equal(place.left + CARD.width, MAP.width);
});

test('a point says its street and how far along, the first only its street', () => {
  const point = { name: 'Aurora Boulevard', metres: 3200, distance: '3.2 km' };
  assert.equal(pointDetail(point), 'Aurora Boulevard · after 3.2 km');
  assert.equal(pointDetail({ ...point, metres: 0, distance: '0 km' }), 'Aurora Boulevard');
});

test('the stretches between selected points are those of neighbours only', () => {
  assert.deepEqual(gapsBetween([2, 3, 4]), [2, 3]);
  assert.deepEqual(gapsBetween([0, 3, 4, 9]), [3]);
  assert.deepEqual(gapsBetween([1, 5]), []);
});

test('several points are named as a run, one by one, or by the two outermost', () => {
  assert.equal(selectionDetail([3, 4, 5]), 'Points 3 to 5');
  assert.equal(selectionDetail([7, 2, 4]), 'Points 2, 4 and 7');
  assert.equal(selectionDetail([1, 3, 5, 7, 9, 11]), 'Between points 1 and 11');
});

test('a switch over several stretches is on only where they all run one way', () => {
  const segments = [{ snap: 'snapped' }, { snap: 'snapped' }, { snap: 'freehand' }];
  assert.equal(sharedMode(segments, [0, 1]), 'snapped');
  assert.equal(sharedMode(segments, [2]), 'freehand');
  assert.equal(sharedMode(segments, [0, 2]), null);
});
