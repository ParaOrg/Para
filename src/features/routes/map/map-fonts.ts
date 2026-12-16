import type { RequestTransformFunction, StyleSpecification } from 'maplibre-gl';

import { glyphsAddress } from '@/shared/config/basemap-glyphs';

/*
 * The map's names in Livvic, the app's own typeface (Figma, "Proposal: Map font — Livvic or Noto
 * Sans"), on every design and every map: SemiBold for the cities, districts and barangays and
 * wherever a design is bold, Medium for every other name (no name is drawn Regular, which reads
 * too tight on the map), Medium Italic for the italic names. Para's own sizes stay a pixel above
 * the design's, which Livvic's shorter lowercase needs.
 *
 * Each is a font stack: the Livvic face, then the Noto Sans it replaces. Para's tiles server holds
 * Livvic for the Latin letters and answers every other range with that Noto Sans
 * (scripts/tiles/fonts/README.md). OpenFreeMap holds no Livvic and answers no stack, so a map
 * drawn from it asks for the Noto Sans alone (`glyphsAsHostsAnswer`): CI's builds, and the
 * opening's fallback (basemap-failover.ts).
 */

/** A weight of the map's names. */
type MapFontWeight = 'semiBold' | 'medium' | 'mediumItalic';

export const MAP_FONTS: Record<MapFontWeight, string[]> = {
  semiBold: ['Livvic SemiBold', 'Noto Sans Bold'],
  medium: ['Livvic Medium', 'Noto Sans Regular'],
  mediumItalic: ['Livvic Medium Italic', 'Noto Sans Italic'],
};

/** The stack each Noto Sans face the served styles name is drawn in instead. */
const LIVVIC_FOR: Readonly<Record<string, string[]>> = {
  'Noto Sans Regular': MAP_FONTS.medium,
  'Noto Sans Italic': MAP_FONTS.mediumItalic,
  'Noto Sans Bold': MAP_FONTS.semiBold,
};

/**
 * `style` with each name in Livvic: every symbol layer whose font is one of the Noto Sans faces
 * takes its stack (LIVVIC_FOR). Run on every style as it is dressed (basemap.ts), so a layer a
 * design adds upstream is in Livvic too, without a change here. A style the map could not fetch
 * and dress is drawn as served, in its Noto Sans: names still show.
 */
export function inMapFonts(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      if (layer.type !== 'symbol' || !Array.isArray(layer.layout?.['text-font'])) return layer;
      const [first] = layer.layout['text-font'];
      const livvic =
        typeof first === 'string' && Object.hasOwn(LIVVIC_FOR, first)
          ? LIVVIC_FOR[first]
          : undefined;
      return livvic ? { ...layer, layout: { ...layer.layout, 'text-font': livvic } } : layer;
    }),
  };
}

/**
 * The map's requests as `transform` sends them, each glyph file asked for as its host can answer
 * it (glyphsAddress), whichever host the style in the map is drawn from now.
 */
export function glyphsAsHostsAnswer(
  transform?: RequestTransformFunction,
): RequestTransformFunction {
  return (url, resourceType) => {
    const asked = glyphsAddress(url);
    const sent = transform?.(asked, resourceType);
    if (sent) return sent;
    return asked === url ? undefined : { url: asked };
  };
}
