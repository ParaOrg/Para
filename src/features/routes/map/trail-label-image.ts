import type { SymbolLayerSpecification } from 'maplibre-gl';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';

import { PIN_PX, PIN_SHADOW_ROOM_PX, roundImage, SHAPE_ONLY } from './round-pin';

/** The label under a flagged stop (5444:2761): its height and its sides' room, in CSS pixels. */
const HEIGHT_PX = 24;
const SIDE_PX = 10;
/** text-xs in semibold, as a canvas takes it. */
export const LABEL_FONT = "600 12px 'Livvic', system-ui, sans-serif";

/** Between a pin and the label under it, in CSS pixels. */
const LABEL_GAP_PX = 4;
/** Zoomed out further than this a ride's flags crowd together, and their places say nothing. */
export const LABEL_MIN_ZOOM = 14;
/**
 * Where a label stands: under its pin, its middle under the pin's. Its layer goes below the pins',
 * which the map places first: a label that would cover a pin, or another label, is left out.
 */
export const LABEL_LAYOUT = {
  'icon-anchor': 'top',
  'icon-offset': [0, PIN_PX / 2 + LABEL_GAP_PX - PIN_SHADOW_ROOM_PX],
  'icon-padding': SHAPE_ONLY,
} as const satisfies SymbolLayerSpecification['layout'];

/** How wide a label's words are, in CSS pixels. */
export function widthOf(text: string): number {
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
