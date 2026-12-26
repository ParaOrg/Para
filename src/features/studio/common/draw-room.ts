import type { MapLibreMap } from 'maplibre-gl';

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
/** The same with the sheet open, or with the card of what came from a recording in it. */
const PHONE_OPEN_FOOT_PX = 460;

/** MapLibre's fit padding, a side at a time. */
interface FitPadding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const pxOf = (map: MapLibreMap, name: string): number =>
  parseFloat(getComputedStyle(map.getContainer()).getPropertyValue(name)) || 0;

/** How much of the map's left the drawing's panel stands over, in pixels. */
export const panelRoom = (map: MapLibreMap): number => pxOf(map, PANEL_ROOM);

/** How much of the map's foot something stands over, in pixels. */
export const footRoom = (map: MapLibreMap): number => pxOf(map, FOOT_ROOM);

/** How far from the map's middle the middle of what the drawing's panel leaves of it is. */
export const roomOffset = (map: MapLibreMap): [number, number] => [
  panelRoom(map) / 2,
  -footRoom(map) / 2,
];

/**
 * Room for a drawn line whole, `margin` clear of the map's edges and of the drawing's panel.
 * `isSheetOpen`: on a phone its sheet opens with the drawing.
 */
export function drawingPadding(map: MapLibreMap, margin: number, isSheetOpen = false): FitPadding {
  const phoneFoot = isSheetOpen ? PHONE_OPEN_FOOT_PX : PHONE_FOOT_PX;
  const { clientWidth, clientHeight } = map.getContainer();
  const width = pxOf(map, PANEL_WIDTH);
  // Its own width where it is not on the page yet: the camera moves as the drawing begins.
  const isMeasured =
    getComputedStyle(map.getContainer()).getPropertyValue(PANEL_ROOM).trim() !== '';
  const panel = isMeasured ? panelRoom(map) : width;
  const isPhone = width === 0;
  // A map too small for the panel and the margins would not be fitted at all.
  return {
    top: margin,
    right: margin,
    left: Math.min(margin + panel, Math.max(margin, clientWidth - 2 * margin)),
    bottom: isPhone ? Math.min(phoneFoot, Math.max(margin, clientHeight - 2.5 * margin)) : margin,
  };
}
