import type { ExpressionSpecification, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';

import { roadWidth } from './line-style';
import { ROUTES_LINE, ROUTES_LINE_COLOUR } from './rail-rest-layers';
import { SELECTED_CASING, SRC } from './saved-routes-layers';
import {
  CASED,
  CASING_COLOUR,
  DASH_COLOUR,
  FADE_FROM,
  FADE_IN,
  LANE_MODES,
  STRIPE_COLOUR,
  VIOLET_FADE,
  alongStops,
  offsetOf,
  type StripeLivery,
} from './stripe-paint';
import type { Twin } from './warm-programs';
import { LANE } from '../model/lanes';
import type { TransportMode } from '../model/routes';

/*
 * The public map's road routes from street zoom: a stripe per road mode in its lane (CONTEXT.md,
 * Stripe and Lane), where the violet line is below it. A chunk of its own, fetched at the map's
 * first idle (use-mode-stripes.ts), so none of it weighs on the page's opening. Its imports are new
 * modules or ones the studio loads too, already in `shared`: one that only the public page and
 * this chunk imported would move into `shared` (vite.config.ts), against the page's budget.
 */

/** A stripe layer, its filter an expression the facing one can join. */
type StripeLayer = LineLayerSpecification & { filter: ExpressionSpecification };

/** A road route of `modes`: no train (a train's `line` names it), and the ferry is in no lane. */
const roadRoutesOf = (modes: readonly TransportMode[]): ExpressionSpecification => [
  'all',
  ['==', ['get', 'line'], ''],
  ['in', ['get', 'mode'], ['literal', modes]],
];

/** A layer on the routes' source from FADE_FROM, so below it a query finds none of them. */
const layerOf = (
  id: string,
  filter: ExpressionSpecification,
  paint: LineLayerSpecification['paint'],
  cap: 'round' | 'butt' = 'round',
): StripeLayer => ({
  id,
  type: 'line',
  source: SRC,
  minzoom: FADE_FROM,
  filter,
  layout: { 'line-cap': cap, 'line-join': 'round' },
  paint,
});

/** A lane's casing (UV Express's and E-Jeep's) under its stripe, and the Carousel's dash over it. */
function stripeLayersOf(livery: StripeLivery): StripeLayer[] {
  const filter = roadRoutesOf(LANE_MODES[livery]);
  const id = `mode-stripe-${livery}`;
  const paint = (colour: string, width: ExpressionSpecification) => ({
    'line-color': colour,
    'line-width': width,
    'line-offset': offsetOf(LANE[livery]),
    'line-opacity': FADE_IN,
  });
  const casing = CASED.includes(livery)
    ? [
        layerOf(
          `${id}-casing`,
          filter,
          paint(
            CASING_COLOUR,
            alongStops((w) => w + 2),
          ),
        ),
      ]
    : [];
  const stripe = layerOf(
    id,
    filter,
    paint(
      STRIPE_COLOUR[livery],
      alongStops((w) => w),
    ),
  );
  if (livery !== 'edsa-carousel') return [...casing, stripe];
  // In the dash's own widths: the legend's 16 on, 20 off at 4 px.
  const dashPaint = {
    ...paint(
      DASH_COLOUR,
      alongStops((w) => w * 0.4),
    ),
    'line-dasharray': [4, 5],
  };
  return [...casing, stripe, layerOf(`${id}-dash`, filter, dashPaint, 'butt')];
}

/**
 * The ferry's violet line from street zoom, where the road routes' violet has gone (README,
 * question 2): a layer of its own painted as the violet line is, so that line's opacity stays the
 * zoom's alone and it keeps the GL program the trains' pale lines share with it.
 */
const FERRY_LAYER = layerOf('mode-stripe-ferry', ['==', ['get', 'mode'], 'ferry'], {
  'line-color': ROUTES_LINE_COLOUR,
  'line-width': roadWidth(0),
});

/** The centre lane's stripe: the first layer added, and the stripes' program for the warm-up. */
const JEEP_STRIPE = 'mode-stripe-jeep';

/** Every layer this module adds, bottom to top: the lanes centre out, then the ferry. */
export const STRIPE_LAYERS: readonly StripeLayer[] = [
  ...(['jeep', 'uv-express', 'bus', 'ejeep', 'edsa-carousel'] as const).flatMap(stripeLayersOf),
  FERRY_LAYER,
];

/**
 * The stripes on `map`, each keeping the `facing` directions alone, as the resting layers do
 * (useFacingRoutes); added the first time, over the trains' pale lines and under the lit lines,
 * with the violet road line fading out as they come in. A basemap switch carries them across with
 * their filters and that fade (basemap.ts, styleTransform).
 */
export function showModeStripes(
  map: Pick<MapLibreMap, 'getLayer' | 'addLayer' | 'setFilter' | 'setPaintProperty'>,
  facing: ExpressionSpecification,
): void {
  const isNew = !map.getLayer(JEEP_STRIPE);
  for (const layer of STRIPE_LAYERS) {
    const filter: ExpressionSpecification = ['all', layer.filter, facing];
    if (isNew) map.addLayer({ ...layer, filter }, SELECTED_CASING);
    else map.setFilter(layer.id, filter);
  }
  if (isNew) map.setPaintProperty(ROUTES_LINE, 'line-opacity', VIOLET_FADE);
}

/**
 * Twins for the stripes' program and the dash's (warm-programs.ts), so the first zoom past 15
 * compiles neither mid-gesture: their paint, clear, at full opacity, as one at 0 is not drawn.
 */
export const STRIPE_TWINS: readonly Twin[] = STRIPE_LAYERS.filter(
  (layer) => layer.id === JEEP_STRIPE || layer.id.endsWith('-dash'),
).map(({ type, paint }) => ({
  type,
  paint: { ...paint, 'line-color': 'transparent', 'line-opacity': 1 },
}));
