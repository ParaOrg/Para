import type { RequestTransformFunction } from 'maplibre-gl';

import { glyphsAddress } from '@/shared/config/basemap-glyphs';

/*
 * The map's names in Livvic, the app's own typeface (Figma, "Proposal: Map font — Livvic or Noto
 * Sans"): SemiBold for the cities, districts and barangays, Medium for the roads, streets, places
 * and hotspots, Medium Italic for the small italic names. The sizes stay a pixel above the
 * design's, which Livvic's shorter lowercase needs.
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
