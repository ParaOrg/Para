import type { MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT, TEXT_COLOURS } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { endImage, startImage } from '@/features/routes/map/trail-end-image';
import { flagImage } from '@/features/routes/map/trail-flag-image';
import { labelImage } from '@/features/routes/map/trail-label-image';
import { FOOT_IMAGE, addFootImage } from '@/features/routes/map/walk-foot';

import { CUT_WORDS } from './along-the-way';
import { pillImage } from './pill-image';
import { CUT_PATHS, PAUSE_PATHS } from './recording-icon-paths';

/*
 * The images a recording stands on the studio's map, by name (6b, 5455:8547): its two ends, a
 * stop flagged, a hinto with its minutes, a ride's name, where it may have been cut, and the
 * arrow along its line.
 */

export const START_IMAGE = 'studio-recording-start';
export const END_IMAGE = 'studio-recording-end';
export const FLAG_IMAGE = 'studio-recording-flag';
export const CUT_IMAGE = 'studio-recording-cut';
export const ARROW_IMAGE = 'studio-recording-arrow';
/** A flagged stop's label is this and the place it is at. */
export const PLACE_IMAGE = 'studio-recording-place:';
/** A hinto's image is this and its words: one image a length. */
export const HINTO_IMAGE = 'studio-recording-hinto:';
/** A ride's name, and the same while its row is pointed at: each followed by its words. */
export const RIDE_IMAGE = 'studio-recording-ride:';
export const RIDE_LIT_IMAGE = 'studio-recording-ride-lit:';

const INK = MAP_COLOURS['Map/Trail/end'];
const BRAND = MAP_COLOURS['Map/RouteLine/surface-selected'];

const hintoImage = (words: string) =>
  pillImage({
    words,
    height: 23,
    side: 7,
    gap: 3,
    icon: { paths: PAUSE_PATHS, size: 14 },
    colour: INK,
    border: { colour: INK, width: 1.5 },
  });

const rideImage = (words: string, isLit: boolean) =>
  pillImage({
    words,
    height: 24,
    side: 10,
    colour: isLit ? BRAND : TEXT_COLOURS['text/secondary'],
    border: { colour: isLit ? BRAND : STUDIO_PAINT['Paint/recording-label-border'], width: 1 },
  });

const cutImage = () =>
  pillImage({
    words: CUT_WORDS,
    height: 26,
    side: 9,
    gap: 5,
    icon: { paths: CUT_PATHS, size: 16 },
    fill: STUDIO_PAINT['Paint/recording-cut'],
    colour: STUDIO_PAINT['Paint/recording-cut-words'],
    border: { colour: STUDIO_PAINT['Paint/recording-cut-words'], width: 1 },
  });

/** The arrow's square, in CSS pixels, and its corners. */
const ARROW_PX = 15;
const ARROW_CORNER_PX = 4;
/** The images are drawn at twice their size, for a sharp screen. */
const SCALE = 2;

/** A small square of the ridden line's colour with an arrow the way the line runs. */
function arrowImage(): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = (ARROW_PX + 2) * SCALE;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(SCALE, SCALE);
  context.beginPath();
  context.roundRect(-ARROW_PX / 2, -ARROW_PX / 2, ARROW_PX, ARROW_PX, ARROW_CORNER_PX);
  context.fillStyle = MAP_COLOURS['Map/Trail/sakay'];
  context.fill();
  context.strokeStyle = MAP_PAINT['Paint/casing'];
  context.lineWidth = 1.35;
  context.stroke();
  context.lineWidth = 0.9;
  context.lineCap = context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(-3.2, 0);
  context.lineTo(3.2, 0);
  context.moveTo(0.6, -2.6);
  context.lineTo(3.2, 0);
  context.lineTo(0.6, 2.6);
  context.stroke();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const FIXED: ReadonlyMap<string, () => ImageData | null> = new Map([
  [START_IMAGE, startImage],
  [END_IMAGE, endImage],
  [FLAG_IMAGE, flagImage],
  [CUT_IMAGE, cutImage],
  [ARROW_IMAGE, arrowImage],
]);

/** The images whose words are in their name. */
const WORDED: readonly (readonly [string, (words: string) => ImageData | null])[] = [
  [PLACE_IMAGE, labelImage],
  [HINTO_IMAGE, hintoImage],
  [RIDE_IMAGE, (words) => rideImage(words, false)],
  [RIDE_LIT_IMAGE, (words) => rideImage(words, true)],
];

function drawingOf(id: string): ImageData | null {
  const worded = WORDED.find(([name]) => id.startsWith(name));
  if (worded) return worded[1](id.slice(worded[0].length));
  return FIXED.get(id)?.() ?? null;
}

/**
 * Gives the map those of `ids` it lacks. MapLibre leaves out a symbol whose image is not there when
 * it is laid out, so each goes in before what it is for, and again as a basemap switch brings a
 * style without any.
 */
export function addRecordingImages(map: MapLibreMap, ids: Iterable<string>): void {
  for (const id of ids) {
    if (id === FOOT_IMAGE) addFootImage(map);
    if (map.hasImage(id)) continue;
    const image = drawingOf(id);
    if (image) map.addImage(id, image, { pixelRatio: SCALE });
  }
}

/** The images every recording may need, whatever its pins say. */
export const FIXED_IMAGES: readonly string[] = [FOOT_IMAGE, ...FIXED.keys()];
