import type { MapLibreMap, PaddingOptions } from 'maplibre-gl';

/*
 * The room a drawing's panel leaves on the map, as the page measures it: the floating panel stands
 * over the map's left, and on a phone its sheet over the map's foot. What stands on the map keeps
 * clear of them by these two properties, set where the page and the map both read them
 * (`data-draw-host`): a camera by `drawingPadding`, the strip, its note and the messages in CSS.
 */

/** How far the floating panel reaches over the map from its left edge. */
export const PANEL_ROOM = '--panel-room';
/** How tall what stands along the map's foot is; the map's tools and the locator read it too. */
export const FOOT_ROOM = '--dock-foot';

/** The panel's width on this screen (studio-drawing.css), for a camera that moves as it opens. */
const PANEL_WIDTH = '--draw-panel-width';
/** A phone's sheet over its summary, with the strip over it. */
const PHONE_FOOT_PX = 236;
/**
 * The same with the sheet open, or with the card of what came from a recording in it, and the
 * strip's note over the strip, which takes two lines on the narrowest phone.
 */
const PHONE_OPEN_FOOT_PX = 524;
/** The strip over a small bar, with the gaps round it: the room under a line is the bar's and this. */
const PHONE_STRIP_PX = 88;
/** A form's sheet pulled down to its bar (SheetBar); a card's behind the drawing is not the drawing's. */
const SMALL_SHEET = '[data-fold-host] [data-sheet-small]';
/** What a phone's screen keeps at its top, where the map runs under it while something is drawn. */
const SCREEN_TOP = '--screen-top-inset';
/** How far the map's tools reach in from a phone's right edge, down from the map's top. */
const PHONE_TOOLS_PX = 60;
/** Half the round mark at a line's end, which stands over the line it ends. */
const END_MARK_PX = 16;

/** MapLibre's fit padding, a side at a time. */
interface FitPadding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const pxOf = (map: MapLibreMap, name: string): number =>
  parseFloat(getComputedStyle(map.getContainer()).getPropertyValue(name)) || 0;

const isPhoneMap = (map: MapLibreMap): boolean => pxOf(map, PANEL_WIDTH) === 0;

/** How much of the map's left the drawing's panel stands over, in pixels. */
export const panelRoom = (map: MapLibreMap): number => pxOf(map, PANEL_ROOM);

/** How much of the map's foot something stands over, in pixels. */
export const footRoom = (map: MapLibreMap): number => pxOf(map, FOOT_ROOM);

/** How far from the map's middle the middle of what the drawing's panel leaves of it is. */
export const roomOffset = (map: MapLibreMap): [number, number] => [
  panelRoom(map) / 2,
  -footRoom(map) / 2,
];

/** The room a phone's sheet leaves a drawn line at the map's foot. */
function phoneFoot(map: MapLibreMap, isSheetOpen: boolean): number {
  const host = map.getContainer().closest('[data-draw-host]');
  if (host?.querySelector(SMALL_SHEET)) return footRoom(map) + PHONE_STRIP_PX;
  return isSheetOpen ? PHONE_OPEN_FOOT_PX : PHONE_FOOT_PX;
}

/**
 * Room for a drawn line whole, `margin` clear of the map's edges and of the drawing's panel.
 * `isSheetOpen`: on a phone its sheet opens with the drawing. One pulled down to its small bar
 * leaves the line that much more of the map.
 */
export function drawingPadding(map: MapLibreMap, margin: number, isSheetOpen = false): FitPadding {
  const { clientWidth, clientHeight } = map.getContainer();
  const width = pxOf(map, PANEL_WIDTH);
  // Its own width where it is not on the page yet: the camera moves as the drawing begins.
  const isMeasured =
    getComputedStyle(map.getContainer()).getPropertyValue(PANEL_ROOM).trim() !== '';
  const panel = isMeasured ? panelRoom(map) : width;
  const isPhone = isPhoneMap(map);
  // A map too small for the panel and the margins would not be fitted at all.
  return {
    top: isPhone ? margin + pxOf(map, SCREEN_TOP) : margin,
    right: margin,
    left: Math.min(margin + panel, Math.max(margin, clientWidth - 2 * margin)),
    bottom: isPhone
      ? Math.min(phoneFoot(map, isSheetOpen), Math.max(margin, clientHeight - 2 * margin))
      : margin,
  };
}

/**
 * Room for what a list or a card on the map shows: `drawingPadding`, except on a phone, where its
 * sheet opens over `sheetShare` of the map at most, and what is shown keeps left of the map's
 * tools, which stand beside it.
 */
export function readingPadding(map: MapLibreMap, margin: number, sheetShare: number): FitPadding {
  if (!isPhoneMap(map)) return drawingPadding(map, margin);
  const sheet = map.getContainer().clientHeight * sheetShare;
  return { top: margin, right: margin + PHONE_TOOLS_PX, left: margin, bottom: sheet + margin / 2 };
}

/** This room, with what it shows left of a phone's map tools too. */
export function clearOfTools(map: MapLibreMap, room: PaddingOptions): PaddingOptions {
  if (!isPhoneMap(map)) return room;
  return { ...room, right: Math.max(room.right ?? 0, PHONE_TOOLS_PX + END_MARK_PX) };
}
