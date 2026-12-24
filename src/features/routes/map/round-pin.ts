import { MAP_PAINT } from '@/design-system/foundation/map-colours';

/*
 * The white round, or pill, that a mark of a recording stands on (2e, 5448:8667), on its small
 * shadow, drawn on a canvas as a map image: the contributor's map's and the studio's.
 */

/** The room every pin's and label's image has round its shape for the shadow, in CSS pixels. */
export const PIN_SHADOW_ROOM_PX = 15;

/** The room round a pin or a label that other symbols keep out of: its shape's, not its shadow's. */
export const SHAPE_ONLY = [-PIN_SHADOW_ROOM_PX];

/** A pin across, in CSS pixels. */
export const PIN_PX = 30;
/** shadow-sm under it (tokens.css), which a canvas cannot read: its blur, its drop, its colour at 12%. */
const SHADOW_PX = 12;
const SHADOW_DROP_PX = 3;
const SHADOW = MAP_PAINT['Paint/pin-shadow'] + '1f';
/** Drawn at twice its size, for a sharp screen. */
const SCALE = 2;

/**
 * A white shape `width` by `height` with round ends, and room round it for its shadow; `draw`
 * paints over it, in CSS pixels, the origin at its middle. Null where there is no canvas.
 */
export function roundImage(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = (width + 2 * PIN_SHADOW_ROOM_PX) * SCALE;
  canvas.height = (height + 2 * PIN_SHADOW_ROOM_PX) * SCALE;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(SCALE, SCALE);
  context.shadowColor = SHADOW;
  context.shadowBlur = SHADOW_PX * SCALE;
  context.shadowOffsetY = SHADOW_DROP_PX * SCALE;
  context.beginPath();
  context.roundRect(-width / 2, -height / 2, width, height, height / 2);
  context.fillStyle = MAP_PAINT['Paint/casing'];
  context.fill();
  context.shadowColor = 'transparent';
  draw(context);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
