import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';

import { BOAT, BOTH_WAYS, LETTERS, STAIRS, type EntranceMark } from './entrance-marks';
import type { Entrance } from '../model/entrance';

/*
 * The EntranceSign as an SVG picture (Figma's set 5417:3987, version A). The one source of both the
 * component (entrance-sign.tsx) and the map's image (entrance-sign-image.ts), so the two cannot
 * differ. No React and no DOM, so a unit check can read it.
 */

/** The sign's heights on the map: with a station's trip open, as usual, and close in. */
export type EntranceSignSize = 20 | 24 | 28;

/** The sign's height as Figma draws it; every measure below is in these units. */
const HEIGHT = 24;
const RIM = 1.5;
const STAIRS_LEFT = 5.5;
const GAP = 3;
const END_PADDING = 6.5;

interface SignLook {
  surface: string;
  marks: string;
  /** A hairline inside the rim: MRT-3's yellow is too pale to end on white by itself. */
  edge?: string;
}

const WHITE = MAP_PAINT['Paint/casing'];

/** Each line's colours, those its stations wear on the map. */
const LOOK: Record<Entrance['line'], SignLook> = {
  'LRT-1': { surface: MAP_COLOURS['Map/Rail/LightRailWayOne/surface'], marks: WHITE },
  'LRT-2': { surface: MAP_COLOURS['Map/Rail/LightRailWayTwo/surface'], marks: WHITE },
  'MRT-3': {
    surface: MAP_COLOURS['Map/Rail/MetroRailWayThree/surface'],
    marks: MAP_COLOURS['Map/RouteLine/Arrow/Inverse'],
    edge: MAP_COLOURS['Map/Rail/MetroRailWayThree/Timeline/surface'],
  },
  PRFS: { surface: MAP_COLOURS['Map/Ferry/surface'], marks: WHITE },
};

/** What stands after the stairs. */
function secondMark({ line, way }: Entrance): EntranceMark {
  if (line === 'PRFS') return BOAT;
  return way === 'Both' ? BOTH_WAYS : LETTERS[way];
}

/** The room the edge takes on each side, which moves what is inside it in by as much. */
const edgeOf = ({ line }: Entrance): number => (LOOK[line].edge ? 1 : 0);

/** The sign's width at 24 high. */
export function entranceSignWidth(entrance: Entrance): number {
  const marks = STAIRS.width + GAP + secondMark(entrance).width;
  return STAIRS_LEFT + marks + END_PADDING + 2 * edgeOf(entrance);
}

function markSvg({ d, top, stroke }: EntranceMark, left: number, colour: string): string {
  const paint = stroke
    ? `fill="none" stroke="${colour}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="${colour}"`;
  return `<path transform="translate(${left} ${top})" ${paint} d="${d}"/>`;
}

/** The sign's surface inside its white rim; an edge is a line centred half a unit further in. */
function surfaceSvg({ surface, edge }: SignLook, width: number): string {
  const inset = edge ? RIM + 0.5 : RIM;
  const round = edge ? 5.5 : 6;
  const line = edge ? ` stroke="${edge}"` : '';
  return `<rect x="${inset}" y="${inset}" width="${width - 2 * inset}" height="${HEIGHT - 2 * inset}" rx="${round}" fill="${surface}"${line}/>`;
}

/**
 * The sign as SVG markup, `height` pixels high and as many whole pixels wide as it needs. It fills
 * them all (preserveAspectRatio): a width rounded down would shrink it off its own top edge.
 */
export function entranceSignSvg(entrance: Entrance, height = HEIGHT): string {
  const look = LOOK[entrance.line];
  const width = entranceSignWidth(entrance);
  const left = STAIRS_LEFT + edgeOf(entrance);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((width * height) / HEIGHT)}" height="${height}" viewBox="0 0 ${width} ${HEIGHT}" preserveAspectRatio="none">`,
    `<rect width="${width}" height="${HEIGHT}" rx="7.5" fill="${WHITE}"/>`,
    surfaceSvg(look, width),
    markSvg(STAIRS, left, look.marks),
    markSvg(secondMark(entrance), left + STAIRS.width + GAP, look.marks),
    '</svg>',
  ].join('');
}

/** The sign as an address an `<img>` or an Image can load without asking the network. */
export function entranceSignUrl(entrance: Entrance, height?: number): string {
  return `data:image/svg+xml,${encodeURIComponent(entranceSignSvg(entrance, height))}`;
}
