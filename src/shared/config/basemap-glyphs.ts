// With its extension: vite.config.ts reads this file, through basemap-style-early.ts, before the
// `@/` alias exists.
import { OPENFREEMAP_HOST } from './basemap-host.ts';

/** OpenFreeMap's glyph files' address, up to the font stack. */
export const OPENFREEMAP_GLYPHS = `${OPENFREEMAP_HOST}/fonts/`;

/**
 * A glyph file's address as its host can answer it. MapLibre asks for a label's whole font stack
 * in one file (`…/Livvic SemiBold,Noto Sans Bold/0-255.pbf`). Para's tiles server answers a stack
 * from the first font it holds (workers/tiles/src/assets.ts); OpenFreeMap answers none, and holds
 * no Livvic, so there the stack's last font is asked for alone: the Noto Sans each of the map's
 * stacks ends with. Any other address is returned as it is.
 */
export function glyphsAddress(url: string): string {
  if (!url.startsWith(OPENFREEMAP_GLYPHS)) return url;
  const [stack = '', ...rest] = url.slice(OPENFREEMAP_GLYPHS.length).split('/');
  const lastFont = stack.split(',').at(-1)?.trim();
  if (!lastFont) return url;
  return [`${OPENFREEMAP_GLYPHS}${lastFont}`, ...rest].join('/');
}
