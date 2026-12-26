import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { PIN_PX, roundImage } from '@/features/routes/map/round-pin';

import { PAUSE_PATHS } from './recording-icon-paths';

/*
 * The discs along an opened recording (the studio's Figma, J4), as its strip has them: S in green,
 * E in orange and a hinto in grey, each in a white ring, drawn on a canvas as map images.
 */

/** The disc across, inside its white ring, in CSS pixels. */
const DISC_PX = 26;
/** What stands in it: the pause's size and its own grid, and the letters' type. */
const ICON_PX = 16;
const ICON_GRID = 20;
const LETTER_FONT = "800 16px 'Livvic', system-ui, sans-serif";

const disc = (colour: string, draw: (context: CanvasRenderingContext2D) => void) =>
  roundImage(PIN_PX, PIN_PX, (context) => {
    context.beginPath();
    context.arc(0, 0, DISC_PX / 2, 0, 2 * Math.PI);
    context.fillStyle = colour;
    context.fill();
    context.fillStyle = MAP_PAINT['Paint/casing'];
    draw(context);
  });

const letter = (words: string, colour: string) =>
  disc(colour, (context) => {
    context.font = LETTER_FONT;
    context.textAlign = 'center';
    const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } =
      context.measureText(words);
    context.fillText(words, 0, (above - below) / 2);
  });

export const startDisc = (): ImageData | null => letter('S', STUDIO_PAINT['Paint/recording-start']);
export const endDisc = (): ImageData | null => letter('E', STUDIO_PAINT['Paint/recording-end']);

export const hintoDisc = (): ImageData | null =>
  disc(STUDIO_PAINT['Paint/recording-hinto'], (context) => {
    context.scale(ICON_PX / ICON_GRID, ICON_PX / ICON_GRID);
    context.translate(-ICON_GRID / 2, -ICON_GRID / 2);
    for (const path of PAUSE_PATHS) context.fill(new Path2D(path));
  });
