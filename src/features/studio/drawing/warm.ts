import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

import { WARM_LEAN } from '@/design-system/foundation/warm-colours';
import { recolouredLayer, type Recolour } from '@/features/routes/map/recolour';

import { PAINT_BY_LAYER } from './warm-paints';
import { TRACK_DASHES_ID, TRACKS, TRACKS_MIN_ZOOM } from './warm-tracks';

/*
 * Warm, the studio's own map style (Figma, frame "5b", 5449:15654): Monochrome's drawing, with its
 * detail, widths, zooms and names as they are (monochrome.ts), in a palette of olive, amber, sky
 * and lime. Two steps: every gray of Monochrome's leans from violet to olive, so nothing it draws
 * stays cold, then the layers the palette names take its colours (warm-paints.ts). Only the light
 * rail's tracks are drawn otherwise (warm-tracks.ts).
 */

/** The most a gray of Monochrome's is saturated: its buildings are 12, its water names 33. */
const GRAY_SATURATION = 15;

/** A gray turned to olive's hue, as light as it was; a colour as it is. */
const toOliveGray: Recolour = (c) => (c.saturation > GRAY_SATURATION ? c : { ...c, ...WARM_LEAN });

/** One of Monochrome's layers in Warm's palette. */
function warmLayer(l: LayerSpecification): LayerSpecification {
  const leaned = recolouredLayer(l, toOliveGray);
  const paint = PAINT_BY_LAYER.get(l.id);
  if (!paint || !('paint' in leaned)) return leaned;
  const painted = { ...leaned, paint: { ...leaned.paint, ...paint } };
  return paint === TRACKS ? { ...painted, minzoom: TRACKS_MIN_ZOOM } : painted;
}

/** Monochrome's style, dressed, in Warm's palette. Pure: the input is left alone. */
export function warmStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.filter((l) => l.id !== TRACK_DASHES_ID);
  return { ...style, layers: layers.map(warmLayer) };
}
