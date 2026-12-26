/** The room round an opened recording, for its pins and their names. */
const ROOM_PX = 64;
/** The least of the map a recording is fitted in, whatever stands over the rest. */
const LEAST_PX = 80;

/** The card On the map with the gap beside it, over a computer's map (map-card.tsx). */
const MAP_CARD_PX = 248 + 16;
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
  const across = map.width - left - 2 * ROOM_PX;
  const clearsCard = hasMapCard && across - MAP_CARD_PX >= WIDE_ENOUGH_PX;
  return {
    top: ROOM_PX,
    right: ROOM_PX + (clearsCard ? MAP_CARD_PX : 0),
    bottom: Math.min(ROOM_PX + foot, Math.max(ROOM_PX, map.height - ROOM_PX - LEAST_PX)),
    left: Math.min(ROOM_PX + left, Math.max(ROOM_PX, map.width - ROOM_PX - LEAST_PX)),
  };
}
