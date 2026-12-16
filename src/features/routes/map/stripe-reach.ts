import type { ExpressionSpecification } from 'maplibre-gl';

import { HIT_EXTRA, roadWidthAt } from './line-style';
import { ACROSS, FADE_FROM, STRIPE_STOPS, footprint, laneCentre } from './stripe-paint';

/*
 * Where a tap finds the stripes (mode-stripes.ts): a tap target wide enough for every lane. Its
 * reach is the fixed lanes' wider side, the E-Jeep's, which no packed set of stripes, centred on
 * the road, reaches past. Loaded only by the stripes' chunk.
 */

/** A stripe's width and the gap at `zoom`, as the layers have them: linear between the stops, flat outside. */
export function stopsAt(zoom: number): { width: number; gap: number } {
  let [lowZoom, lowWidth, lowGap] = STRIPE_STOPS[0] ?? [0, 0, 0];
  if (zoom <= lowZoom) return { width: lowWidth, gap: lowGap };
  for (const [z, width, gap] of STRIPE_STOPS) {
    if (zoom <= z) {
      const t = (zoom - lowZoom) / (z - lowZoom);
      return { width: lowWidth + t * (width - lowWidth), gap: lowGap + t * (gap - lowGap) };
    }
    [lowZoom, lowWidth, lowGap] = [z, width, gap];
  }
  return { width: lowWidth, gap: lowGap };
}

/** How far the tap target reaches past the outermost stripe's edge, each side, in px. */
const HIT_PAD_PX = 3;

/** The furthest any stripe's edge sits from the road's centre, in px. */
const reachOf = (width: number, gap: number): number =>
  Math.max(...ACROSS.map((l) => Math.abs(laneCentre(l, width, gap)) + footprint(l, width) / 2));

/**
 * The tap target's width on the public map: the unlit line's own (roadWidth(HIT_EXTRA)) below the
 * stripes, then every lane and a little more, so a mouse's small box finds the outermost stripe.
 * The zoom's alone, as before, so the target keeps its one program. Exponential at the line's own
 * base, which follows its curve exactly up to FADE_FROM; past it an extra stop at 17 keeps the
 * curve within a fraction of a pixel of the stripes' straight-line growth, under the padding.
 */
export const HIT_WIDTH: ExpressionSpecification = [
  'interpolate',
  ['exponential', 1.3],
  ['zoom'],
  10,
  roadWidthAt(10, HIT_EXTRA),
  FADE_FROM,
  roadWidthAt(FADE_FROM, HIT_EXTRA),
  ...[15, 16, 17, 18].flatMap((z) => {
    const { width, gap } = stopsAt(z);
    return [z, 2 * (reachOf(width, gap) + HIT_PAD_PX)];
  }),
];
