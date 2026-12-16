import type { ExpressionSpecification, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';

import { setDrawnPieces } from './clearly-nearest';
import { roadWidth } from './line-style';
import { ROUTES_LINE, ROUTES_LINE_COLOUR } from './rail-rest-layers';
import { HIT, SELECTED_CASING, SRC } from './saved-routes-layers';
import {
  CASED,
  CASING_COLOUR,
  CASING_PX,
  DASH_COLOUR,
  FADE_FROM,
  FADE_IN,
  LANE_MODES,
  STRIPE_COLOUR,
  STRIPE_OFFSET,
  VIOLET_FADE,
  alongStops,
  type StripeLivery,
} from './stripe-paint';
import { HIT_WIDTH } from './stripe-reach';
import { STRIPES_SRC, addStripeSource, drawnPiecesOn, setFacing } from './stripe-source';
import type { Twin } from './warm-programs';
import type { TransportMode } from '../model/routes';

/*
 * The public map's road routes from street zoom: a stripe per road mode, packed towards the road's
 * centre with the others running there (CONTEXT.md, Stripe and Lane), drawn from a source of its
 * own (stripe-source.ts), where the violet line is below it. A chunk of its own, fetched as the map
 * is made (use-mode-stripes.ts), so none of it weighs on the page's opening code. Its imports are
 * new modules or ones the studio loads too, already in `shared`: one that only the public page and
 * this chunk imported would move into `shared` (vite.config.ts), against the page's budget.
 */

/** A stripe layer, its filter an expression the facing one can join. */
interface StripeLayer extends LineLayerSpecification {
  filter: ExpressionSpecification;
}

/** A layer on `source` from FADE_FROM, so below it a query finds none of them. */
const layerOf = (
  id: string,
  source: string,
  filter: ExpressionSpecification,
  paint: LineLayerSpecification['paint'],
  cap: 'round' | 'butt' = 'round',
): StripeLayer => ({
  id,
  type: 'line',
  source,
  minzoom: FADE_FROM,
  filter,
  layout: { 'line-cap': cap, 'line-join': 'round' },
  paint,
});

/** A lane's casing (UV Express's and E-Jeep's) under its stripe, and the Carousel's dash over it. */
function stripeLayersOf(livery: StripeLivery): StripeLayer[] {
  const filter: ExpressionSpecification = ['in', ['get', 'mode'], ['literal', LANE_MODES[livery]]];
  const id = `mode-stripe-${livery}`;
  const paint = (colour: string, width: ExpressionSpecification) => ({
    'line-color': colour,
    'line-width': width,
    'line-offset': STRIPE_OFFSET,
    'line-opacity': FADE_IN,
  });
  const casingWidth = alongStops((w) => w + 2 * CASING_PX);
  const casing = CASED.includes(livery)
    ? [layerOf(`${id}-casing`, STRIPES_SRC, filter, paint(CASING_COLOUR, casingWidth))]
    : [];
  const stripe = layerOf(
    id,
    STRIPES_SRC,
    filter,
    paint(
      STRIPE_COLOUR[livery],
      alongStops((w) => w),
    ),
  );
  if (livery !== 'edsa-carousel') return [...casing, stripe];
  // In the dash's own widths: the legend's 16 on, 20 off at 4 px.
  const dashWidth = alongStops((w) => w * 0.4);
  const dashPaint = { ...paint(DASH_COLOUR, dashWidth), 'line-dasharray': [4, 5] };
  return [...casing, stripe, layerOf(`${id}-dash`, STRIPES_SRC, filter, dashPaint, 'butt')];
}

/**
 * The violet line from street zoom for whatever has no lane and no line of its own: the ferry,
 * which keeps its violet at every zoom (the owner's call), and a train whose line is not named.
 * Painted as the violet line is, so that line's opacity stays the zoom's alone and it keeps the GL
 * program the trains' pale lines share with it.
 */
const STRIPED: readonly TransportMode[] = Object.values(LANE_MODES).flat();
const VIOLET_KEPT = layerOf(
  'mode-stripe-violet',
  SRC,
  // No named train (its `line` names it), and none of the striped modes.
  ['all', ['==', ['get', 'line'], ''], ['!', ['in', ['get', 'mode'], ['literal', STRIPED]]]],
  {
    'line-color': ROUTES_LINE_COLOUR,
    'line-width': roadWidth(0),
  },
);

/** The centre lane's stripe: the first layer added, and the stripes' program for the warm-up. */
const JEEP_STRIPE = 'mode-stripe-jeep';

/** Every layer this module adds, bottom to top: the lanes centre out, then the violet kept. */
export const STRIPE_LAYERS: readonly StripeLayer[] = [
  ...(['jeep', 'uv-express', 'bus', 'ejeep', 'edsa-carousel'] as const).flatMap(stripeLayersOf),
  VIOLET_KEPT,
];

/**
 * The stripes on `map`, each keeping the directions `facingIds` names alone, as the resting layers
 * do (useFacingRoutes); added the first time, with their source, over the trains' pale lines and
 * under the lit lines, with the violet road line fading out as they come in, the tap target
 * widened over every lane, and a tap measured to the piece of stripe it lands on. A basemap switch
 * carries the source and layers across with their filters and paint (basemap.ts, styleTransform).
 */
export function showModeStripes(map: MapLibreMap, facingIds: readonly string[]): void {
  const isNew = !map.getLayer(JEEP_STRIPE);
  if (isNew) addStripeSource(map);
  setFacing(map, facingIds);
  const facing: ExpressionSpecification = ['in', ['get', 'id'], ['literal', facingIds]];
  for (const layer of STRIPE_LAYERS) {
    const filter: ExpressionSpecification = ['all', layer.filter, facing];
    if (isNew) map.addLayer({ ...layer, filter }, SELECTED_CASING);
    else map.setFilter(layer.id, filter);
  }
  if (!isNew) return;
  map.setPaintProperty(ROUTES_LINE, 'line-opacity', VIOLET_FADE);
  map.setPaintProperty(HIT, 'line-width', HIT_WIDTH);
  setDrawnPieces(map, drawnPiecesOn(map));
}

export { setLitStripes, syncStripes } from './stripe-source';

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
