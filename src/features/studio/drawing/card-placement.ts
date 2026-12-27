/**
 * Where the selected point's card stands over the map (Figma 5448:3365): under its point, else
 * over it, else beside it, wherever it fits whole. It never covers its own point, and slides
 * along its edge to stay in the room it has. Pure, so tests/unit/point-card-test.mjs can hold it.
 */

export interface Size {
  width: number;
  height: number;
}

/** A place in the room, from its top left corner, in pixels. */
export interface Spot {
  x: number;
  y: number;
}

export type CardSide = 'below' | 'above' | 'right' | 'left';

export interface CardPlace {
  left: number;
  top: number;
  side: CardSide;
  /** Where along the edge that faces the point the pointer stands, from the card's own corner. */
  pointerAt: number;
}

/** From the point's centre to the card, past the selected point's halo and the pointer's tip. */
export const CARD_GAP_PX = 26;
/** The pointer keeps this far from the card's corners, which are round. */
const POINTER_INSET_PX = 28;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

/** The room each side of the point has for the card; it fits where nothing is left over. */
function overflowAt(side: CardSide, point: Spot, card: Size, room: Size): number {
  const needed = CARD_GAP_PX + (side === 'below' || side === 'above' ? card.height : card.width);
  const has = {
    below: room.height - point.y,
    above: point.y,
    right: room.width - point.x,
    left: point.x,
  }[side];
  return Math.max(0, needed - has);
}

const SIDES: readonly CardSide[] = ['below', 'above', 'right', 'left'];

/** The card's place for a point in the room. Where it fits on no side, the one nearest to it. */
export function placeCard(
  at: Spot,
  card: Size,
  room: Size,
  sides: readonly CardSide[] = SIDES,
): CardPlace {
  // Panned out of the room, the point keeps its card at the edge it left by.
  const point = { x: clamp(at.x, 0, room.width), y: clamp(at.y, 0, room.height) };
  const overflows = sides.map((side) => overflowAt(side, point, card, room));
  const side = sides[overflows.indexOf(Math.min(...overflows))];

  if (side === 'below' || side === 'above') {
    const left = clamp(point.x - card.width / 2, 0, room.width - card.width);
    const top = side === 'below' ? point.y + CARD_GAP_PX : point.y - CARD_GAP_PX - card.height;
    const pointerAt = clamp(point.x - left, POINTER_INSET_PX, card.width - POINTER_INSET_PX);
    return { left, top, side, pointerAt };
  }
  const top = clamp(point.y - card.height / 2, 0, room.height - card.height);
  const left = side === 'right' ? point.x + CARD_GAP_PX : point.x - CARD_GAP_PX - card.width;
  const pointerAt = clamp(point.y - top, POINTER_INSET_PX, card.height - POINTER_INSET_PX);
  return { left, top, side, pointerAt };
}
