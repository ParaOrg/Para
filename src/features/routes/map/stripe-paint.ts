import type { ExpressionSpecification } from 'maplibre-gl';

import { MAP_COLOURS, MODE_COLOURS } from '@/design-system/foundation/map-colours';

import type { LANE, Lane } from '../model/lanes';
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
 * The Carousel's dash. The design's white has no Map/… variable yet (README, question 7), so it is
 * the chevrons' white until the design names one.
 */
export const DASH_COLOUR = MAP_COLOURS['Map/RouteLine/Arrow/Rest'];

/** A stripe's width, [zoom, px]: linear between, flat outside. Stripes touch, with no gap. */
export const STRIPE_STOPS: readonly (readonly [number, number])[] = [
  [15, 2.5],
  [16, 3.5],
  [18, 5],
];

/** The stripes come in, and the violet line goes, across these zooms. */
export const [FADE_FROM, FADE_TO] = [14.5, 15];

/** A paint along STRIPE_STOPS, each stop's value worked out from the stripe's width there. */
export function alongStops(
  at: (width: number) => number | ExpressionSpecification,
): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], ...STRIPE_STOPS.flatMap(([z, w]) => [z, at(w)])];
}

/**
 * Lane × width × the direction's lane side (+1 for a feature without one), to the right of its
 * drawing way. Data-driven in every lane, the centre's too, so all the stripe layers and their
 * casings are drawn by one GL program.
 */
export const offsetOf = (lane: Lane): ExpressionSpecification =>
  alongStops((w) => ['*', lane * w, ['coalesce', ['get', 'side'], 1]]);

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
