import { MAP_COLOURS } from '@/design-system/foundation/map-colours';

import { roundImage } from './round-pin';

/** The label beside a flagged stop (5444:2761): its height and its sides' room, in CSS pixels. */
const HEIGHT_PX = 24;
const SIDE_PX = 10;
/** text-xs in semibold, as a canvas takes it. */
export const LABEL_FONT = "600 12px 'Livvic', system-ui, sans-serif";

function widthOf(text: string): number {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return 0;
  context.font = LABEL_FONT;
  return Math.ceil(context.measureText(text).width);
}

/** A white pill with the stop's place on it. */
export const labelImage = (place: string): ImageData | null =>
  roundImage(widthOf(place) + 2 * SIDE_PX, HEIGHT_PX, (context) => {
    context.font = LABEL_FONT;
    context.textAlign = 'center';
    context.fillStyle = MAP_COLOURS['Map/Trail/flag'];
    // The letters' own line centred in the pill, as the browser centres a line of text.
    const { fontBoundingBoxAscent: above, fontBoundingBoxDescent: below } =
      context.measureText(place);
    context.fillText(place, 0, (above - below) / 2);
  });
