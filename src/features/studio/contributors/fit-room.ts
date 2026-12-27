/** The room round an opened recording, for its pins and their names. */
const ROOM_PX = 64;
/** The least of the map a recording is fitted in, whatever stands over the rest. */
const LEAST_PX = 80;

/** The card On the map with the gap beside it, over a computer's map (map-card.tsx). */
const MAP_CARD_PX = 248 + 16;
/** The map's own tools down its right edge, and half a pin; a phone has them over its map alone. */
const TOOLS_ROOM_PX = 104;
const PHONE_UNDER_PX = 640;
/** Narrower than this the line is not made smaller still to clear that card, which is short. */
const WIDE_ENOUGH_PX = 480;

interface Taken {
  /** How far the panel reaches over the map from its left. */
  left: number;
  /** How tall the phone's sheet, or the strip, stands over its foot. */
  foot: number;
  hasMapCard: boolean;
}

/** The padding that fits an opened recording in the part of the map the panel and strip leave clear. */
export function fitRoom(map: { width: number; height: number }, { left, foot, hasMapCard }: Taken) {
  const edge = map.width < PHONE_UNDER_PX ? ROOM_PX : TOOLS_ROOM_PX;
  const across = map.width - left - ROOM_PX - edge;
  const clearsCard = hasMapCard && across - MAP_CARD_PX >= WIDE_ENOUGH_PX;
  return {
    top: ROOM_PX,
    right: clearsCard ? ROOM_PX + MAP_CARD_PX : edge,
    bottom: Math.min(ROOM_PX + foot, Math.max(ROOM_PX, map.height - ROOM_PX - LEAST_PX)),
    left: Math.min(ROOM_PX + left, Math.max(ROOM_PX, map.width - ROOM_PX - LEAST_PX)),
  };
}
