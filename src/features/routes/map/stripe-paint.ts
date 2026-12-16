import type { ExpressionSpecification } from 'maplibre-gl';

import { MAP_COLOURS, MODE_COLOURS } from '@/design-system/foundation/map-colours';

import type { LANE } from '../model/lanes';
import type { TransportMode } from '../model/routes';

/*
 * How the mode stripes are painted (mode-stripes.ts): which modes each lane draws, in which colour,
 * how wide, and how far off the road's centre. Loaded only by the stripes' own chunk, and so are
 * its imports' new modules: see mode-stripes.ts.
 */

export type StripeLivery = keyof typeof LANE;

/** The modes each lane draws, by the colour each wears (liveryOf): P2P UV Express's, the tricycle Jeep's. */
export const LANE_MODES = {
  jeep: ['jeepney', 'tricycle'],
  'uv-express': ['uv_express', 'p2p'],
  bus: ['bus'],
  ejeep: ['e_jeepney'],
  'edsa-carousel': ['busway'],
} as const satisfies Record<StripeLivery, readonly TransportMode[]>;

/**
 * A stripe's colour: its lit line's (LIVERY_LINE), its card's (RouteCard, 4629:22776). Read from
 * MODE_COLOURS, as livery-line.ts is loaded by the public page alone (see mode-stripes.ts).
 */
export const STRIPE_COLOUR = {
  jeep: MODE_COLOURS['Card/Jeep/Jeep-surface'],
  'uv-express': MODE_COLOURS['Card/UVExpress/UVExpress-surface-border'],
  bus: MODE_COLOURS['Card/Bus/Bus-surface'],
  ejeep: MODE_COLOURS['Card/Ejeep/Ejeep-surface-border'],
  'edsa-carousel': MODE_COLOURS['Card/Red/Red-surface'],
} satisfies Record<StripeLivery, string>;

/** The two pale stripes' casing, the lit lines' rim, so they show on the light basemap. */
export const CASING_COLOUR = MAP_COLOURS['Map/RouteLine/casing'];
export const CASED: readonly StripeLivery[] = ['uv-express', 'ejeep'];

/**
 * The Carousel's dash, white in the design, which has no Map/… variable for it yet: the chevrons'
 * white until it names one.
 */
export const DASH_COLOUR = MAP_COLOURS['Map/RouteLine/Arrow/Rest'];

/**
 * A stripe's width and the gap of basemap left between neighbouring stripes, [zoom, width px,
 * gap px]: linear between, flat outside. The gap is about a third of the width at every zoom, so
 * it scales as the stripes do.
 */
export const STRIPE_STOPS: readonly (readonly [number, number, number])[] = [
  [15, 2.75, 0.9],
  [16, 3.85, 1.25],
  [18, 5.5, 1.8],
];

/** How far a casing shows past its stripe, each side. */
export const CASING_PX = 1;

/** The lanes across the road, left to right of a direction's drawing way: lane −2 to +2. */
export const ACROSS: readonly StripeLivery[] = [
  'edsa-carousel',
  'bus',
  'jeep',
  'uv-express',
  'ejeep',
];

/** The stripes come in, and the violet line goes, across these zooms. */
export const [FADE_FROM, FADE_TO] = [14.5, 15];

/** A paint along STRIPE_STOPS, each stop's value worked out from the width and gap there. */
export function alongStops(
  at: (width: number, gap: number) => number | ExpressionSpecification,
): ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    ...STRIPE_STOPS.flatMap(([z, w, gap]) => [z, at(w, gap)]),
  ];
}

/** What a stripe takes across the road: its width, and its casing's either side where it has one. */
export const footprint = (livery: StripeLivery, width: number): number =>
  width + (CASED.includes(livery) ? 2 * CASING_PX : 0);

/**
 * How far a lane's centre sits from the road's centre, in px, to the right of the drawing way: the
 * footprints of the stripes from the centre lane out to it, with a gap between each two. A casing
 * is counted in its stripe's footprint, so it never covers a neighbour. Where a line brought no
 * breaks to pack it by (packing.ts), its stripe keeps this fixed lane.
 */
export function laneCentre(livery: StripeLivery, width: number, gap: number): number {
  const centre = ACROSS.indexOf('jeep');
  const at = ACROSS.indexOf(livery);
  const between = at > centre ? ACROSS.slice(centre, at + 1) : ACROSS.slice(at, centre + 1);
  const span =
    between.reduce((sum, l) => sum + footprint(l, width), 0) -
    footprint('jeep', width) / 2 -
    footprint(livery, width) / 2 +
    gap * (between.length - 1);
  return Math.sign(at - centre) * span;
}

/** The property a stripe's piece carries its offset at stop `zoom` in: `o15`, `o16`, `o18`. */
export const offsetKey = (zoom: number): string => `o${zoom}`;

/**
 * A stripe's offset: its piece's own at each stop (stripe-source.ts), linear between; 0 for a
 * feature without them, the warm-up's speck. Data-driven in every lane alike, so all the stripe
 * layers and their casings are drawn by one GL program.
 */
export const STRIPE_OFFSET: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  ...STRIPE_STOPS.flatMap(([z]): [number, ExpressionSpecification] => [
    z,
    ['coalesce', ['get', offsetKey(z)], 0],
  ]),
];

/** The stripes' opacity: in over FADE_FROM–FADE_TO. */
export const FADE_IN: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  FADE_FROM,
  0,
  FADE_TO,
  1,
];

/** The violet road line's: gone by FADE_TO, yet still laid out, so the full-line read and a tap find it. */
export const VIOLET_FADE: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  FADE_FROM,
  1,
  FADE_TO,
  0,
];
