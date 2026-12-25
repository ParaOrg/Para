/** The room round an opened recording, for its pins and their names. */
const ROOM_PX = 64;
/** The share of a phone's map under the panel, which stands over its foot. */
const SHEET_SHARE = 0.55;
/** The panel's own width as a card over the map's left, with the gap before it. */
const CARD_PX = 16 + 384;

/** How tall an opened recording's strip is along the map's foot (map-foot.tsx). */
export const STRIP_PX = 216;

/** Where the panel stands: beside the map, a card over its left, or a sheet over its foot. */
export type PanelPlace = 'beside' | 'card' | 'sheet';

/** The padding that fits an opened recording in the part of the map the panel and strip leave clear. */
export const fitRoom = (place: PanelPlace, mapHeight: number, isStripAtFoot: boolean) => ({
  top: ROOM_PX,
  right: ROOM_PX,
  bottom:
    ROOM_PX + (place === 'sheet' ? mapHeight * SHEET_SHARE : 0) + (isStripAtFoot ? STRIP_PX : 0),
  left: ROOM_PX + (place === 'card' ? CARD_PX : 0),
});
