import type { MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';

/*
 * What a recording's trail carries besides its line (1c and 2e, 5448:5661): where it began and
 * ended, a flag at each flagged stop, and the way a ridden stretch goes. Figma's drawings, painted
 * on a canvas as map images.
 */

export const START_IMAGE = 'recording-trail-start';
export const END_IMAGE = 'recording-trail-end';
export const FLAG_IMAGE = 'recording-trail-flag';
export const ARROW_IMAGE = 'recording-trail-arrow';

/** Figma's Start: a dark disc with the S cut out of it, on its 24 px grid. */
const START =
  'M12 24C18.6274 24 24 18.6274 24 12C24 5.37259 18.6274 -2.6226e-06 12 -2.6226e-06C5.3726 -2.6226e-06 0 5.37259 0 12C0 18.6274 5.3726 24 12 24ZM11.9219 20.2308C11.2539 20.2308 10.5541 20.1592 9.82249 20.0161C9.09086 19.8888 8.399 19.6821 7.74688 19.3958C7.0948 19.1095 6.53812 18.7596 6.07689 18.3461C5.77468 18.0598 5.5918 17.7576 5.52817 17.4395C5.46454 17.1055 5.48839 16.7953 5.59972 16.509C5.71109 16.2227 5.88604 16.0001 6.12459 15.841C6.37909 15.6661 6.65741 15.5865 6.95962 15.6025C7.26179 15.6184 7.564 15.7535 7.86617 16.008C8.47055 16.5329 9.09882 16.9146 9.7509 17.1532C10.403 17.3758 11.1187 17.4872 11.8981 17.4872C12.8683 17.4872 13.6317 17.344 14.1884 17.0578C14.761 16.7715 15.0473 16.3341 15.0473 15.7456C15.0473 15.3957 14.8723 15.0856 14.5224 14.8152C14.1884 14.5448 13.5681 14.2824 12.6615 14.0279L9.98948 13.2883C8.49444 12.8748 7.38905 12.334 6.6733 11.666C5.95759 10.9821 5.59972 10.0914 5.59972 8.99399C5.59972 7.92833 5.87012 7.00586 6.41087 6.22656C6.96755 5.43126 7.74688 4.82692 8.74891 4.41338C9.7509 3.98392 10.912 3.76923 12.2321 3.76923C12.916 3.76923 13.576 3.86463 14.2122 4.05551C14.8643 4.23047 15.4608 4.46905 16.0015 4.77126C16.5423 5.05754 16.9876 5.39152 17.3376 5.77321C17.6238 6.05957 17.7908 6.3617 17.8385 6.67984C17.9022 6.98204 17.8703 7.26833 17.7431 7.53868C17.6159 7.80904 17.425 8.02381 17.1705 8.18284C16.932 8.34187 16.6616 8.4055 16.3594 8.37372C16.0572 8.34187 15.7471 8.18284 15.4289 7.89656C14.9836 7.5148 14.4746 7.19674 13.9021 6.94223C13.3454 6.6878 12.7649 6.56054 12.1605 6.56054C11.5402 6.54462 10.9915 6.62417 10.5143 6.79913C10.0372 6.95816 9.66342 7.18877 9.39307 7.49098C9.13856 7.79319 9.01134 8.17488 9.01134 8.63612C9.01134 9.09735 9.17037 9.45523 9.48847 9.70973C9.80657 9.94824 10.3951 10.1868 11.2539 10.4254L13.9259 11.165C14.9438 11.4513 15.7868 11.7853 16.4548 12.167C17.1387 12.5328 17.6477 12.9861 17.9817 13.5269C18.3316 14.0676 18.5065 14.7357 18.5065 15.5309C18.5065 16.5806 18.2123 17.4554 17.6238 18.1552C17.0513 18.8391 16.2719 19.356 15.2858 19.7059C14.2997 20.0558 13.1784 20.2308 11.9219 20.2308Z';

/** Figma's End: the disc with an E, 20 across, its grid 0.4 higher than Start's. */
const END =
  'M10.4 20.4C16.1438 20.4 20.8 15.7438 20.8 10C20.8 4.25625 16.1438 -0.400001 10.4 -0.400001C4.65625 -0.400001 0 4.25625 0 10C0 15.7438 4.65625 20.4 10.4 20.4ZM7.20566 16.427C6.73245 16.427 6.36794 16.2991 6.11211 16.0433C5.85632 15.7875 5.72842 15.423 5.72842 14.9497V5.05026C5.72842 4.57702 5.85632 4.2125 6.11211 3.95671C6.36794 3.70091 6.73245 3.57298 7.20566 3.57298H13.8629C14.2338 3.57298 14.528 3.66888 14.7454 3.86074C14.9629 4.03984 15.0716 4.3084 15.0716 4.66654C15.0716 5.02467 14.9629 5.29967 14.7454 5.49147C14.528 5.68333 14.2338 5.7793 13.8629 5.7793H8.35677V8.58027H13.4216C13.7926 8.58027 14.0868 8.67624 14.3042 8.8681C14.5216 9.0599 14.6303 9.3349 14.6303 9.69303C14.6303 10.0512 14.5216 10.3262 14.3042 10.518C14.0868 10.6971 13.7926 10.7866 13.4216 10.7866H8.35677V14.2207H13.8629C14.2338 14.2207 14.528 14.3167 14.7454 14.5085C14.9629 14.7003 15.0716 14.9753 15.0716 15.3335C15.0716 15.6916 14.9629 15.9666 14.7454 16.1584C14.528 16.3375 14.2338 16.427 13.8629 16.427H7.20566Z';

/** The Icon Set's `falgstop` (Figma's spelling), on its 24 px grid. */
const FLAG =
  'M9.87622 20.25V11.25H15.8816C16.369 11.25 16.7771 11.25 17.0891 11.2315C17.3972 11.2132 17.7352 11.1735 18.0237 11.0273C18.8958 10.5853 19.3348 9.58348 19.0305 8.64356C18.9297 8.3324 18.7134 8.06718 18.509 7.84278C18.2968 7.60979 18.0061 7.32721 17.6524 6.98343L17.6262 6.95801C17.4822 6.81806 17.3961 6.73414 17.3352 6.66797C17.3025 6.63246 17.2873 6.61253 17.2815 6.6045C17.2472 6.53814 17.2472 6.46187 17.2815 6.39551C17.2873 6.3875 17.3025 6.3676 17.3352 6.33204C17.3961 6.26587 17.4822 6.18196 17.6262 6.042L17.6502 6.01866C18.0045 5.67431 18.2966 5.3905 18.509 5.15723C18.7134 4.93283 18.9297 4.66761 19.0305 4.35645C19.3348 3.41653 18.8958 2.41469 18.0237 1.97266C17.7352 1.8265 17.3972 1.78683 17.0891 1.76856C16.7751 1.74995 16.3714 1.74997 15.8799 1.75L9.87622 1.75001L8.62622 1.75C8.21201 1.75 7.87622 2.08579 7.87622 2.5V20.25V21.2501C7.87627 21.7975 8.3163 22.2424 8.86199 22.25H8.89045C9.43614 22.2424 9.87617 21.7975 9.87622 21.2501V20.25Z';

/** The Icon Set's `arrow-up`, on its 12 px grid. */
const ARROW = [
  'M5.5498 9.5V2.75C5.5498 2.50147 5.75147 2.2998 6 2.2998C6.24853 2.2998 6.4502 2.50147 6.4502 2.75V9.5C6.4502 9.74853 6.24853 9.9502 6 9.9502C5.75147 9.9502 5.5498 9.74853 5.5498 9.5Z',
  'M6.08301 2.05469C6.27517 2.07496 6.45172 2.16127 6.58838 2.24365C6.75675 2.34518 6.93062 2.48161 7.1001 2.63135C7.44031 2.93195 7.80576 3.32445 8.13623 3.70508C8.46861 4.0879 8.77465 4.46939 8.99707 4.75439C9.10847 4.89714 9.19952 5.01645 9.2627 5.1001C9.29421 5.14183 9.31905 5.17461 9.33594 5.19727C9.3444 5.20861 9.35101 5.21762 9.35547 5.22363C9.35763 5.22655 9.35919 5.22889 9.36035 5.23047C9.36095 5.23127 9.36149 5.23198 9.36182 5.23242L9.3623 5.23291L9.3877 5.27148C9.50374 5.46781 9.45459 5.72409 9.26709 5.8623C9.06698 6.00969 8.78508 5.96671 8.6377 5.7666C8.63748 5.76632 8.63666 5.76572 8.63623 5.76514C8.63529 5.76386 8.63375 5.76187 8.63184 5.75928C8.6279 5.75396 8.62209 5.74586 8.61426 5.73535C8.59842 5.7141 8.5748 5.68229 8.54443 5.64209C8.4837 5.56168 8.39562 5.44653 8.2876 5.30811C8.07105 5.03063 7.7753 4.66205 7.45654 4.29492C7.13592 3.92565 6.80073 3.56801 6.50439 3.30615C6.35568 3.17475 6.2272 3.07665 6.12354 3.01416C6.05604 2.97348 6.0162 2.95863 6 2.95312C5.98381 2.95863 5.94397 2.97348 5.87646 3.01416C5.7728 3.07665 5.64432 3.17475 5.49561 3.30615C5.19926 3.56801 4.86408 3.92564 4.54346 4.29492C4.22471 4.66205 3.92894 5.03063 3.7124 5.30811C3.60438 5.44653 3.5163 5.56168 3.45557 5.64209C3.42521 5.68229 3.40158 5.7141 3.38574 5.73535C3.37791 5.74586 3.3721 5.75396 3.36816 5.75928C3.36624 5.76187 3.36471 5.76386 3.36377 5.76514C3.36334 5.76572 3.363 5.76632 3.36279 5.7666C3.21542 5.96672 2.93303 6.00968 2.73291 5.8623C2.53294 5.71489 2.49036 5.43297 2.6377 5.23291L2.63818 5.23242C2.63851 5.23198 2.63905 5.23127 2.63965 5.23047C2.64081 5.22889 2.64237 5.22655 2.64453 5.22363C2.64899 5.21762 2.65561 5.20861 2.66406 5.19727C2.68095 5.1746 2.70579 5.14182 2.7373 5.1001C2.80048 5.01645 2.89153 4.89714 3.00293 4.75439C3.22534 4.46939 3.53139 4.0879 3.86377 3.70508C4.19424 3.32445 4.55969 2.93195 4.8999 2.63135C5.06938 2.48161 5.24325 2.34518 5.41162 2.24365C5.56776 2.14953 5.77586 2.0498 6 2.0498L6.08301 2.05469Z',
];

/** A pin across, its shadow's room left out; and the arrow's square. In CSS pixels. */
const PIN_PX = 30;
const ARROW_PX = 18;
/** shadow-sm under a pin: its blur, and the room round the pin that it takes. */
const SHADOW_PX = 12;
const SHADOW_ROOM_PX = 15;
/** shadow-sm's colour (tokens.css), which a canvas cannot read. */
const SHADOW = 'rgb(43 43 43 / 0.12)';
/** Drawn at twice its size, for a sharp screen. */
const SCALE = 2;

/** A square canvas `size` CSS pixels across, drawn on by `draw`: null where there is no canvas. */
function imageOf(
  size: number,
  draw: (context: CanvasRenderingContext2D) => void,
): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = size * SCALE;
  canvas.height = size * SCALE;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(SCALE, SCALE);
  draw(context);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** A round pin on its shadow, holding what `draw` paints with the origin at its middle. */
function pinImage(
  fill: string,
  draw: (context: CanvasRenderingContext2D) => void,
): ImageData | null {
  const size = PIN_PX + 2 * SHADOW_ROOM_PX;
  return imageOf(size, (context) => {
    context.translate(size / 2, size / 2);
    context.shadowColor = SHADOW;
    context.shadowBlur = SHADOW_PX * SCALE;
    context.shadowOffsetY = 3 * SCALE;
    context.beginPath();
    context.arc(0, 0, PIN_PX / 2, 0, 2 * Math.PI);
    context.fillStyle = MAP_PAINT['Paint/casing'];
    context.fill();
    context.shadowColor = 'transparent';
    context.fillStyle = fill;
    draw(context);
  });
}

const INK = MAP_COLOURS['Map/Trail/flag'];

function flagImage(): ImageData | null {
  return pinImage(INK, (context) => {
    context.beginPath();
    context.arc(0, 0, PIN_PX / 2 - 2, 0, 2 * Math.PI);
    context.fill();
    context.scale(16 / 24, 16 / 24);
    context.translate(-12, -12);
    context.fillStyle = MAP_PAINT['Paint/casing'];
    context.fill(new Path2D(FLAG));
  });
}

function startImage(): ImageData | null {
  return pinImage(INK, (context) => {
    context.translate(-12, -12);
    context.fill(new Path2D(START), 'evenodd');
  });
}

function endImage(): ImageData | null {
  return pinImage(INK, (context) => {
    context.scale(24 / 20.8, 24 / 20.8);
    context.translate(-10.4, -10);
    context.fill(new Path2D(END), 'evenodd');
  });
}

/** The way the ride goes: a square in the line's blue, edged in white, its arrow up. */
function arrowImage(): ImageData | null {
  return imageOf(ARROW_PX, (context) => {
    context.fillStyle = MAP_PAINT['Paint/casing'];
    context.beginPath();
    context.roundRect(0, 0, ARROW_PX, ARROW_PX, 5);
    context.fill();
    context.fillStyle = MAP_COLOURS['Map/Trail/recording'];
    context.beginPath();
    context.roundRect(1.5, 1.5, ARROW_PX - 3, ARROW_PX - 3, 3.5);
    context.fill();
    context.translate((ARROW_PX - 12) / 2, (ARROW_PX - 12) / 2);
    context.fillStyle = MAP_PAINT['Paint/casing'];
    for (const path of ARROW) context.fill(new Path2D(path));
  });
}

const IMAGES: ReadonlyMap<string, () => ImageData | null> = new Map([
  [START_IMAGE, startImage],
  [END_IMAGE, endImage],
  [FLAG_IMAGE, flagImage],
  [ARROW_IMAGE, arrowImage],
]);

/** Gives the map the trail's image `id`, if it is one and the map lacks it: a basemap switch brings a style without them. */
export function addTrailImage(map: MapLibreMap, id: string): void {
  const draw = IMAGES.get(id);
  if (!draw || map.hasImage(id)) return;
  const image = draw();
  if (image) map.addImage(id, image, { pixelRatio: SCALE });
}

/** Gives the map every image the trail is drawn with. */
export function addTrailImages(map: MapLibreMap): void {
  for (const id of IMAGES.keys()) addTrailImage(map, id);
}
