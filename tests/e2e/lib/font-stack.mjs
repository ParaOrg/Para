// How the own tiles server answers a glyph request for a font stack ("Livvic SemiBold,Noto Sans
// Bold"), for its stand-in (own-tiles-stand-in.mjs): the Worker's reading (workers/tiles/src/
// assets.ts) over the fonts its bucket holds. Repeated here because the suites run under plain
// Node, which cannot load the Worker's extensionless imports; tests/unit/own-fonts-test.mjs holds
// the two to the same answers.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The fonts the bucket holds: Para's own (scripts/tiles/fonts), then OpenFreeMap's copies. */
export const FONT_DIRS = [
  fileURLToPath(new URL('../../../scripts/tiles/fonts/', import.meta.url)),
  fileURLToPath(new URL('../fixtures/basemap/fonts/', import.meta.url)),
];
/** As far as the Worker reads a stack. */
export const MAX_FONTSTACK = 3;

/** The fonts a stack names, in the order the Worker tries them. */
export const stackFonts = (stack) =>
  stack
    .split(',')
    .slice(0, MAX_FONTSTACK)
    .map((font) => font.trim());

/**
 * A glyph range as the Worker answers it, for a decoded `/assets/fonts/<stack>/<range>.pbf`: the
 * file of the first font of the stack the bucket holds, or null when it holds none (or the path
 * is no glyph range). OpenFreeMap answers no stack, so only the own host's stand-in reads one.
 */
export function glyphAnswer(path) {
  const glyphs = /^\/assets\/fonts\/([^/]+)\/(\d+-\d+\.pbf)$/.exec(path);
  if (!glyphs) return null;
  for (const font of stackFonts(glyphs[1])) {
    for (const dir of FONT_DIRS) {
      const file = join(dir, font, glyphs[2]);
      if (existsSync(file)) {
        return { contentType: 'application/x-protobuf', body: readFileSync(file) };
      }
    }
  }
  return null;
}
