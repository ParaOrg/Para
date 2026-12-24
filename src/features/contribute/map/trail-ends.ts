import type { MapLibreMap, StyleImageInterface } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import type { LngLat } from '@/shared/utils/geo';

/*
 * The pins where a recording began and ended (1c, 5448:5661): Figma's S and E discs, drawn on a
 * canvas as map images. They stand over the line's two ends and leave its own look alone.
 */

export const START_IMAGE = 'recording-trail-start';
export const END_IMAGE = 'recording-trail-end';

/** Figma's Start: a dark disc with the S cut out of it, on its 24 px grid. */
const START =
  'M12 24C18.6274 24 24 18.6274 24 12C24 5.37259 18.6274 -2.6226e-06 12 -2.6226e-06C5.3726 -2.6226e-06 0 5.37259 0 12C0 18.6274 5.3726 24 12 24ZM11.9219 20.2308C11.2539 20.2308 10.5541 20.1592 9.82249 20.0161C9.09086 19.8888 8.399 19.6821 7.74688 19.3958C7.0948 19.1095 6.53812 18.7596 6.07689 18.3461C5.77468 18.0598 5.5918 17.7576 5.52817 17.4395C5.46454 17.1055 5.48839 16.7953 5.59972 16.509C5.71109 16.2227 5.88604 16.0001 6.12459 15.841C6.37909 15.6661 6.65741 15.5865 6.95962 15.6025C7.26179 15.6184 7.564 15.7535 7.86617 16.008C8.47055 16.5329 9.09882 16.9146 9.7509 17.1532C10.403 17.3758 11.1187 17.4872 11.8981 17.4872C12.8683 17.4872 13.6317 17.344 14.1884 17.0578C14.761 16.7715 15.0473 16.3341 15.0473 15.7456C15.0473 15.3957 14.8723 15.0856 14.5224 14.8152C14.1884 14.5448 13.5681 14.2824 12.6615 14.0279L9.98948 13.2883C8.49444 12.8748 7.38905 12.334 6.6733 11.666C5.95759 10.9821 5.59972 10.0914 5.59972 8.99399C5.59972 7.92833 5.87012 7.00586 6.41087 6.22656C6.96755 5.43126 7.74688 4.82692 8.74891 4.41338C9.7509 3.98392 10.912 3.76923 12.2321 3.76923C12.916 3.76923 13.576 3.86463 14.2122 4.05551C14.8643 4.23047 15.4608 4.46905 16.0015 4.77126C16.5423 5.05754 16.9876 5.39152 17.3376 5.77321C17.6238 6.05957 17.7908 6.3617 17.8385 6.67984C17.9022 6.98204 17.8703 7.26833 17.7431 7.53868C17.6159 7.80904 17.425 8.02381 17.1705 8.18284C16.932 8.34187 16.6616 8.4055 16.3594 8.37372C16.0572 8.34187 15.7471 8.18284 15.4289 7.89656C14.9836 7.5148 14.4746 7.19674 13.9021 6.94223C13.3454 6.6878 12.7649 6.56054 12.1605 6.56054C11.5402 6.54462 10.9915 6.62417 10.5143 6.79913C10.0372 6.95816 9.66342 7.18877 9.39307 7.49098C9.13856 7.79319 9.01134 8.17488 9.01134 8.63612C9.01134 9.09735 9.17037 9.45523 9.48847 9.70973C9.80657 9.94824 10.3951 10.1868 11.2539 10.4254L13.9259 11.165C14.9438 11.4513 15.7868 11.7853 16.4548 12.167C17.1387 12.5328 17.6477 12.9861 17.9817 13.5269C18.3316 14.0676 18.5065 14.7357 18.5065 15.5309C18.5065 16.5806 18.2123 17.4554 17.6238 18.1552C17.0513 18.8391 16.2719 19.356 15.2858 19.7059C14.2997 20.0558 13.1784 20.2308 11.9219 20.2308Z';

/** Figma's End: the disc with an E, 20 across, its grid 0.4 higher than Start's. */
const END =
  'M10.4 20.4C16.1438 20.4 20.8 15.7438 20.8 10C20.8 4.25625 16.1438 -0.400001 10.4 -0.400001C4.65625 -0.400001 0 4.25625 0 10C0 15.7438 4.65625 20.4 10.4 20.4ZM7.20566 16.427C6.73245 16.427 6.36794 16.2991 6.11211 16.0433C5.85632 15.7875 5.72842 15.423 5.72842 14.9497V5.05026C5.72842 4.57702 5.85632 4.2125 6.11211 3.95671C6.36794 3.70091 6.73245 3.57298 7.20566 3.57298H13.8629C14.2338 3.57298 14.528 3.66888 14.7454 3.86074C14.9629 4.03984 15.0716 4.3084 15.0716 4.66654C15.0716 5.02467 14.9629 5.29967 14.7454 5.49147C14.528 5.68333 14.2338 5.7793 13.8629 5.7793H8.35677V8.58027H13.4216C13.7926 8.58027 14.0868 8.67624 14.3042 8.8681C14.5216 9.0599 14.6303 9.3349 14.6303 9.69303C14.6303 10.0512 14.5216 10.3262 14.3042 10.518C14.0868 10.6971 13.7926 10.7866 13.4216 10.7866H8.35677V14.2207H13.8629C14.2338 14.2207 14.528 14.3167 14.7454 14.5085C14.9629 14.7003 15.0716 14.9753 15.0716 15.3335C15.0716 15.6916 14.9629 15.9666 14.7454 16.1584C14.528 16.3375 14.2338 16.427 13.8629 16.427H7.20566Z';

/** A pin across, white round its disc; and the disc's own width. In CSS pixels. */
const PIN_PX = 30;
const DISC_PX = 24;
/** shadow-sm under a pin: its blur, and the room round the pin that it takes. */
const SHADOW_PX = 12;
const SHADOW_ROOM_PX = 15;
/** shadow-sm's colour (tokens.css), which a canvas cannot read. */
const SHADOW = 'rgb(43 43 43 / 0.12)';
/** Drawn at twice its size, for a sharp screen. */
const SCALE = 2;

interface Disc {
  path: string;
  /** Its width and its middle, on its own grid. */
  width: number;
  middle: readonly [number, number];
}

const DISCS: ReadonlyMap<string, Disc> = new Map([
  [START_IMAGE, { path: START, width: 24, middle: [12, 12] }],
  [END_IMAGE, { path: END, width: 20.8, middle: [10.4, 10] }],
]);

/** A disc in its white round, on its shadow; null where there is no canvas. */
function pinImage({ path, width, middle }: Disc): ImageData | null {
  const size = (PIN_PX + 2 * SHADOW_ROOM_PX) * SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.translate(size / 2, size / 2);
  context.scale(SCALE, SCALE);
  context.shadowColor = SHADOW;
  context.shadowBlur = SHADOW_PX * SCALE;
  context.shadowOffsetY = 3 * SCALE;
  context.beginPath();
  context.arc(0, 0, PIN_PX / 2, 0, 2 * Math.PI);
  context.fillStyle = MAP_PAINT['Paint/casing'];
  context.fill();
  context.shadowColor = 'transparent';
  context.scale(DISC_PX / width, DISC_PX / width);
  context.translate(-middle[0], -middle[1]);
  context.fillStyle = MAP_COLOURS['Map/Trail/end'];
  context.fill(new Path2D(path), 'evenodd');
  return context.getImageData(0, 0, size, size);
}

/** Gives the map the pin `id`, if it is one and the map lacks it: a basemap switch brings a style without them. */
export function addEndImage(map: MapLibreMap, id: string): void {
  const disc = DISCS.get(id);
  if (!disc || map.hasImage(id)) return;
  const image = pinImage(disc);
  if (image) map.addImage(id, image, { pixelRatio: SCALE });
}

/** Where a recording began and ended; null for an end it has not got. */
export interface TrailEnds {
  startAt: LngLat | null;
  endAt: LngLat | null;
}

/** The ends as points of the trail's source, each naming its pin. */
export function endPoints({ startAt, endAt }: TrailEnds): Array<{ at: LngLat; image: string }> {
  return [
    ...(startAt ? [{ at: startAt, image: START_IMAGE }] : []),
    ...(endAt ? [{ at: endAt, image: END_IMAGE }] : []),
  ];
}

/** Adds the ends' layer over the trail's line: a point of `source` whose kind is `end`. */
export function addTrailEnds(map: MapLibreMap, source: string): void {
  addEndImage(map, START_IMAGE);
  addEndImage(map, END_IMAGE);
  map.addLayer({
    id: 'recording-trail-ends',
    type: 'symbol',
    source,
    filter: ['==', ['get', 'kind'], 'end'],
    layout: {
      'icon-image': ['get', 'image'],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
}
